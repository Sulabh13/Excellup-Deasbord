import { useState, useEffect, useCallback } from 'react'
import { attendanceService, batchService } from '../../services'
import {
  PageHeader, Card, StatsCard, DataTable, StatusBadge, Button, EmptyState
} from '../../components/ui'
import { Download, ClipboardList, Users, CheckCircle2, XCircle, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

export default function AttendancePage() {
  const [batches, setBatches] = useState([])
  const [records, setRecords] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [filters, setFilters] = useState(() => ({
    batchId: '',
    date: new Date().toISOString().slice(0, 10),
  }))

  useEffect(() => {
    batchService.getAll().then((r) => setBatches(r.data.data || [])).catch(() => {})
  }, [])

  const fetchAttendance = useCallback(async () => {
    if (!filters.batchId || !filters.date) return
    try {
      const r = await attendanceService.getByBatchDate(filters.batchId, filters.date)
      setRecords(r.data.data?.records || [])
      setSummary(r.data.data?.summary || null)
      setError('')
    } catch {
      setError('Failed to load attendance records. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [filters.batchId, filters.date])

  useEffect(() => {
    if (!filters.batchId || !filters.date) return
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        setLoading(true)
        fetchAttendance()
      }
    })
    return () => { active = false }
  }, [fetchAttendance, filters.batchId, filters.date])

  const handleExport = async () => {
    setExporting(true)
    try {
      const r = await attendanceService.exportCSV({ batchId: filters.batchId })
      const url = URL.createObjectURL(new Blob([r.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `attendance-${filters.date}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Attendance CSV exported')
    } catch {
      toast.error('Export failed')
    } finally {
      setExporting(false)
    }
  }

  const columns = [
    {
      key: 'student',
      label: 'Student',
      render: (r) => (
        <div>
          <p className="font-medium text-gray-900">{r.student?.name || 'Student'}</p>
          <p className="font-mono text-xs text-gray-500 sm:hidden">{r.student?.studentId || '—'}</p>
        </div>
      ),
    },
    {
      key: 'studentId',
      label: 'Student ID',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell font-mono text-xs text-gray-600',
      render: (r) => r.student?.studentId || '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'remark',
      label: 'Remark',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-500',
      render: (r) => r.remark || '—',
    },
    {
      key: 'markedBy',
      label: 'Marked By',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-500',
      render: (r) => r.markedBy?.name || '—',
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Attendance Log"
        description="Inspect batch-wise daily attendance records and export CSV logs."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Attendance' }]}
        actions={
          <Button
            variant="secondary"
            size="md"
            leftIcon={Download}
            disabled={!filters.batchId}
            loading={exporting}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            aria-label="Select batch"
            className="input-field"
            value={filters.batchId}
            onChange={(e) => setFilters((f) => ({ ...f, batchId: e.target.value }))}
          >
            <option value="">Select Batch...</option>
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
            value={filters.date}
            onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
          />
        </div>
      </Card>

      {summary && filters.batchId && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Total Marked" value={summary.total ?? 0} icon={Users} color="purple" />
          <StatsCard title="Present" value={summary.present ?? 0} icon={CheckCircle2} color="green" />
          <StatsCard title="Absent" value={summary.absent ?? 0} icon={XCircle} color="red" />
          <StatsCard title="Late" value={summary.late ?? 0} icon={Clock} color="orange" />
        </div>
      )}

      {!filters.batchId ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Select a batch to view attendance"
            description="Choose any active batch and date above to inspect attendance status and remarks."
          />
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={records}
          loading={loading}
          error={error}
          onRetry={() => {
            setLoading(true)
            fetchAttendance()
          }}
          emptyState={{
            icon: ClipboardList,
            title: 'No attendance marked for this date',
            description: `No records were submitted on ${new Date(filters.date).toLocaleDateString('en-IN')} for this batch.`,
          }}
          mobileRender={(r) => (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-gray-900 text-sm truncate">{r.student?.name}</p>
                <p className="text-xs font-mono text-gray-500">{r.student?.studentId}</p>
                {r.remark && <p className="text-xs text-gray-500 mt-1">{r.remark}</p>}
              </div>
              <StatusBadge status={r.status} />
            </div>
          )}
        />
      )}
    </div>
  )
}
