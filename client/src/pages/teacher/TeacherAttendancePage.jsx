import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { attendanceService, batchService } from '../../services'
import {
  PageHeader, Card, StatsCard, Button, SearchInput, ConfirmDialog,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { CheckCircle2, XCircle, Clock, CheckSquare, ClipboardList, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function TeacherAttendancePage() {
  const [searchParams] = useSearchParams()
  const initialBatchId = searchParams.get('batchId') || ''

  const [batches, setBatches] = useState([])
  const [batchId, setBatchId] = useState(initialBatchId)
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [todayMax] = useState(() => new Date().toISOString().slice(0, 10))
  const [students, setStudents] = useState([])
  const [attendance, setAttendance] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmSave, setConfirmSave] = useState(false)
  const [search, setSearch] = useState('')
  const [existingRecord, setExistingRecord] = useState(false)

  useEffect(() => {
    batchService
      .getAll()
      .then((r) => {
        const list = r.data?.data || []
        setBatches(list)
        if (list.length > 0) {
          setBatchId((prev) => prev || list[0]._id)
        }
      })
      .catch(() => toast.error('Failed to load batches'))
  }, [])

  const loadBatchData = useCallback(async () => {
    if (!batchId || !date) return
    try {
      const [stuRes, attRes] = await Promise.all([
        batchService.getStudents(batchId),
        attendanceService.getByBatchDate(batchId, date),
      ])
      const rawList = stuRes.data?.data || []
      const stuList = rawList.map((item) => {
        if (item.student && typeof item.student === 'object') {
          return {
            _id: item.student._id,
            name: item.student.name || 'Student',
            studentId: item.student.studentId || '—',
            email: item.student.email,
          }
        }
        return {
          _id: item._id,
          name: item.name || 'Student',
          studentId: item.studentId || '—',
          email: item.email,
        }
      })
      setStudents(stuList)

      const records =
        attRes.data?.data?.records || (Array.isArray(attRes.data?.data) ? attRes.data.data : [])
      if (records.length > 0) {
        setExistingRecord(true)
        const map = {}
        records.forEach((r) => {
          const sid = r.student?._id || r.student
          if (sid) map[sid] = r.status
        })
        setAttendance(map)
      } else {
        setExistingRecord(false)
        const def = {}
        stuList.forEach((s) => { def[s._id] = 'present' })
        setAttendance(def)
      }
      setError('')
    } catch {
      setError('Failed to load batch roster or attendance. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [batchId, date])

  useEffect(() => {
    if (!batchId || !date) return
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        setLoading(true)
        loadBatchData()
      }
    })
    return () => { active = false }
  }, [batchId, date, loadBatchData])

  const markAll = (status) => {
    const updated = {}
    students.forEach((s) => { updated[s._id] = status })
    setAttendance(updated)
  }

  const setStatus = (sid, status) => setAttendance((prev) => ({ ...prev, [sid]: status }))

  const handleSave = async () => {
    if (!batchId) return toast.error('Select a batch')
    setSaving(true)
    try {
      const records = students.map((s) => ({
        studentId: s._id,
        status: attendance[s._id] || 'absent',
      }))
      await attendanceService.mark({ batchId, date, records })
      toast.success(existingRecord ? 'Attendance updated!' : 'Attendance saved!')
      setExistingRecord(true)
      setConfirmSave(false)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save attendance')
    } finally {
      setSaving(false)
    }
  }

  const filtered = students.filter((s) =>
    (s.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.studentId || '').toLowerCase().includes(search.toLowerCase())
  )

  const counts = { present: 0, absent: 0, late: 0 }
  students.forEach((s) => {
    const st = attendance[s._id] || 'present'
    if (counts[st] !== undefined) counts[st] += 1
    else counts.absent += 1
  })

  const statusBtn = (sid, status, label, Icon, activeClass) => {
    const isSelected = attendance[sid] === status
    return (
      <button
        type="button"
        onClick={() => setStatus(sid, status)}
        aria-pressed={isSelected}
        className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
          isSelected
            ? activeClass
            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
        }`}
      >
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Mark Attendance"
        description="Quickly mark or update daily classroom attendance for your assigned batches."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'Attendance' }]}
        actions={
          batchId && students.length > 0 && (
            <Button
              variant="primary"
              size="md"
              leftIcon={CheckSquare}
              onClick={() => setConfirmSave(true)}
            >
              {existingRecord ? 'Update Attendance' : 'Save Attendance'}
            </Button>
          )
        }
      />

      {existingRecord && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs sm:text-sm text-amber-900"
        >
          <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0" aria-hidden="true" />
          <span>Attendance has already been recorded for this date. Changes below will update the existing sheet.</span>
        </div>
      )}

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            aria-label="Select batch"
            className="input-field"
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
          >
            <option value="">Select Batch *</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name} ({b.batchCode})
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Select date"
            className="input-field"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            max={todayMax}
          />
        </div>
      </Card>

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadBatchData()
          }}
        />
      ) : loading ? (
        <LoadingSkeleton variant="table" rows={5} cols={3} />
      ) : !batchId ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Select a batch to begin"
            description="Choose one of your assigned batches above to mark attendance."
          />
        </Card>
      ) : students.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="No students enrolled in this batch"
            description="Students must be enrolled in this batch before attendance can be marked."
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <StatsCard title="Present" value={counts.present} icon={CheckCircle2} color="green" />
            <StatsCard title="Absent" value={counts.absent} icon={XCircle} color="red" />
            <StatsCard title="Late" value={counts.late} icon={Clock} color="orange" />
          </div>

          <Card className="p-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex gap-2 flex-wrap">
                <Button variant="success" size="sm" leftIcon={CheckSquare} onClick={() => markAll('present')}>
                  All Present
                </Button>
                <Button variant="danger" size="sm" leftIcon={XCircle} onClick={() => markAll('absent')}>
                  All Absent
                </Button>
              </div>
              <div className="sm:w-72">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Filter student..."
                  ariaLabel="Filter students"
                />
              </div>
            </div>
          </Card>

          <Card noPadding>
            <div className="divide-y divide-gray-100">
              {filtered.map((s, idx) => (
                <div
                  key={s._id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4 transition-colors ${
                    attendance[s._id] === 'present'
                      ? 'bg-emerald-50/30'
                      : attendance[s._id] === 'absent'
                        ? 'bg-rose-50/30'
                        : 'bg-amber-50/30'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs text-gray-400 w-6 flex-shrink-0 tabular-nums">{idx + 1}.</span>
                    <div className="w-9 h-9 rounded-full bg-primary-50 flex items-center justify-center text-primary-700 font-semibold text-sm flex-shrink-0">
                      {(s.name || 'S')[0]?.toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 truncate">{s.name || 'Student'}</p>
                      <p className="text-xs font-mono text-gray-500">{s.studentId || '—'}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-shrink-0 justify-end">
                    {statusBtn(s._id, 'present', 'Present', CheckCircle2, 'bg-emerald-600 text-white shadow-sm')}
                    {statusBtn(s._id, 'absent', 'Absent', XCircle, 'bg-rose-600 text-white shadow-sm')}
                    {statusBtn(s._id, 'late', 'Late', Clock, 'bg-amber-500 text-white shadow-sm')}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="flex justify-end">
            <Button
              variant="primary"
              size="lg"
              leftIcon={CheckSquare}
              onClick={() => setConfirmSave(true)}
            >
              {existingRecord ? 'Update Attendance' : 'Save Attendance'}
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={confirmSave}
        onClose={() => setConfirmSave(false)}
        onConfirm={handleSave}
        isLoading={saving}
        variant="primary"
        title={existingRecord ? 'Update Attendance Record' : 'Confirm Attendance Submission'}
        message={`Save attendance for ${students.length} students on ${new Date(date).toLocaleDateString('en-IN')}? (Present: ${counts.present}, Absent: ${counts.absent}, Late: ${counts.late})`}
        confirmLabel={existingRecord ? 'Update Now' : 'Save Attendance'}
      />
    </div>
  )
}
