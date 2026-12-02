import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { batchService } from '../../services'
import {
  PageHeader, Card, Drawer, Button, StatusBadge,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { Layers, Users, Clock, Calendar, ClipboardList, Eye } from 'lucide-react'

export default function TeacherBatchesPage() {
  const navigate = useNavigate()
  const [batches, setBatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [drawerBatch, setDrawerBatch] = useState(null)
  const [roster, setRoster] = useState([])
  const [rosterLoading, setRosterLoading] = useState(false)

  const loadBatches = useCallback(async () => {
    try {
      const r = await batchService.getAll()
      setBatches(r.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load your assigned batches. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadBatches()
    })
    return () => { active = false }
  }, [loadBatches])

  const openRoster = async (batch) => {
    setDrawerBatch(batch)
    setRosterLoading(true)
    try {
      const r = await batchService.getStudents(batch._id)
      const raw = r.data?.data || []
      const normalized = raw
        .map((item) => (item.student && typeof item.student === 'object' ? item.student : item))
        .filter((s) => s?._id)
      setRoster(normalized)
    } catch {
      setRoster([])
    } finally {
      setRosterLoading(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="My Batches"
        description={`${batches.length} assigned batch${batches.length === 1 ? '' : 'es'} • Inspect schedules, student rosters, and mark daily attendance`}
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'My Batches' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={ClipboardList} onClick={() => navigate('/teacher/attendance')}>
            Mark Attendance
          </Button>
        }
      />

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadBatches()
          }}
        />
      ) : batches.length === 0 ? (
        <Card>
          <EmptyState
            icon={Layers}
            title="No batches assigned yet"
            description="Once the institute administrator assigns a batch to you, its schedule and student roster will appear here."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {batches.map((b) => (
            <Card key={b._id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-bold text-primary-700 bg-primary-50 px-2 py-0.5 rounded">
                      {b.batchCode}
                    </span>
                    <h3 className="font-bold text-gray-900 text-base mt-2 truncate">{b.name}</h3>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      {b.course?.name || 'Course'} {b.subject?.name ? `• ${b.subject.name}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={b.isActive !== false ? 'active' : 'inactive'} />
                </div>

                <div className="bg-gray-50 rounded-xl p-3 space-y-1.5 text-xs text-gray-600">
                  <p className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" aria-hidden="true" />
                    <span className="truncate">{b.schedule || 'Schedule not configured'}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">
                      {b.enrolledCount ?? 0} / {b.maxStudents || 50} students enrolled
                    </span>
                  </p>
                  {b.startDate && (
                    <p className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" aria-hidden="true" />
                      <span className="tabular-nums">
                        Started {new Date(b.startDate).toLocaleDateString('en-IN')}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={Eye}
                  className="flex-1"
                  onClick={() => openRoster(b)}
                >
                  Roster
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={ClipboardList}
                  className="flex-1"
                  onClick={() => navigate(`/teacher/attendance?batchId=${b._id}`)}
                >
                  Attendance
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Drawer
        isOpen={!!drawerBatch}
        onClose={() => setDrawerBatch(null)}
        title={drawerBatch?.name || 'Batch Roster'}
        subtitle={drawerBatch ? `${drawerBatch.batchCode} • ${drawerBatch.course?.name || ''}` : ''}
        footer={
          drawerBatch && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={ClipboardList}
              onClick={() => {
                const id = drawerBatch._id
                setDrawerBatch(null)
                navigate(`/teacher/attendance?batchId=${id}`)
              }}
            >
              Mark Today&apos;s Attendance
            </Button>
          )
        }
      >
        {rosterLoading ? (
          <div className="space-y-2.5">
            {[...Array(5)].map((_, i) => <div key={i} className="h-12 skeleton" />)}
          </div>
        ) : roster.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students enrolled yet"
            description="Students assigned to this batch will appear here."
            compact
          />
        ) : (
          <div className="divide-y divide-gray-100 border border-gray-200/80 rounded-xl overflow-hidden">
            {roster.map((stu, idx) => (
              <div key={stu._id} className="flex items-center gap-3 px-4 py-3 bg-white">
                <span className="text-xs text-gray-400 w-5 tabular-nums">{idx + 1}.</span>
                <div className="w-8 h-8 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-semibold text-xs flex-shrink-0">
                  {stu.name?.[0]?.toUpperCase() || 'S'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{stu.name}</p>
                  <p className="text-xs font-mono text-gray-500 truncate">{stu.studentId || stu.email}</p>
                </div>
                <StatusBadge status={stu.isActive !== false ? 'active' : 'inactive'} />
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  )
}
