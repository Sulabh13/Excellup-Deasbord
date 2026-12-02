import { useState, useEffect, useCallback } from 'react'
import { batchService, studentService } from '../../services'
import { useAuth } from '../../context/AuthContext'
import {
  PageHeader, Card, LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { Layers, Users, Calendar, User } from 'lucide-react'

export default function StudentBatchPage() {
  const { user } = useAuth()
  const [batch, setBatch] = useState(null)
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadBatch = useCallback(async () => {
    if (!user?._id) {
      setLoading(false)
      return
    }
    try {
      const r = await studentService.getById(user._id)
      const batchId = r.data?.data?.profile?.batch?._id || r.data?.data?.profile?.batch
      if (!batchId) {
        setBatch(null)
        setLoading(false)
        return
      }
      const [bRes, sRes] = await Promise.all([
        batchService.getById(batchId),
        batchService.getStudents(batchId),
      ])
      const rawBatch = bRes.data?.data
      setBatch(rawBatch?.batch || rawBatch)

      const rawStudents = sRes.data?.data || []
      const studentList = rawStudents.map((item) => {
        if (item.student && typeof item.student === 'object') {
          return {
            _id: item.student._id,
            name: item.student.name || 'Student',
            studentId: item.student.studentId || '—',
          }
        }
        return {
          _id: item._id,
          name: item.name || 'Student',
          studentId: item.studentId || '—',
        }
      })
      setStudents(studentList)
      setError('')
    } catch {
      setError('Failed to load your batch details. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [user?._id])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadBatch()
    })
    return () => { active = false }
  }, [loadBatch])

  if (loading) return <LoadingSkeleton variant="page" />

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="My Batch" description="Your assigned batch schedule and classmates" />
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadBatch()
          }}
        />
      </div>
    )
  }

  if (!batch) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="My Batch" description="Your assigned batch schedule and classmates" />
        <Card>
          <EmptyState
            icon={Layers}
            title="No batch assigned yet"
            description="Self-paced online learners or newly admitted students will see batch details here once assigned."
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="My Batch"
        description="View your batch schedule, assigned faculty, and classmates."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'My Batch' }]}
      />

      <Card>
        <div className="flex items-center gap-4 mb-5 pb-4 border-b border-gray-100">
          <div className="w-12 h-12 bg-primary-50 text-primary-700 rounded-xl flex items-center justify-center flex-shrink-0">
            <Layers className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-gray-900 text-lg truncate">{batch.name}</h2>
            <p className="text-primary-700 font-mono text-xs font-semibold">{batch.batchCode}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          {[
            ['Course', batch.course?.name || '—', Layers],
            ['Faculty / Teacher', batch.teacher?.name || '—', User],
            ['Class Schedule', batch.schedule || '—', Calendar],
            ['Start Date', batch.startDate ? new Date(batch.startDate).toLocaleDateString('en-IN') : '—', Calendar],
            ['End Date', batch.endDate ? new Date(batch.endDate).toLocaleDateString('en-IN') : '—', Calendar],
            ['Classmates', `${students.length} students`, Users],
          ].map(([k, v]) => (
            <div key={k} className="bg-gray-50 rounded-xl p-3.5 border border-gray-100">
              <p className="text-[11px] uppercase tracking-wider font-medium text-gray-500">{k}</p>
              <p className="font-semibold text-gray-900 mt-0.5">{v}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title={`Classmates (${students.length})`} subtitle="Peers enrolled in your batch">
        {students.length === 0 ? (
          <EmptyState icon={Users} title="No classmates listed yet" description="Peers enrolled in this batch will appear here." compact />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {students.map((s) => (
              <div key={s._id} className="flex items-center gap-3 bg-gray-50 border border-gray-100 rounded-xl p-3">
                <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-semibold text-sm flex-shrink-0">
                  {(s.name || 'S')[0]?.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 text-sm truncate">{s.name || 'Student'}</p>
                  <p className="text-xs font-mono text-gray-500 truncate">{s.studentId || '—'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
