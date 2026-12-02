import { useState, useEffect, useCallback } from 'react'
import { batchService } from '../../services'
import {
  PageHeader, Card, DataTable, SearchInput, StatusBadge
} from '../../components/ui'
import { GraduationCap } from 'lucide-react'
import toast from 'react-hot-toast'

export default function StudentListPage() {
  const [batches, setBatches] = useState([])
  const [batchId, setBatchId] = useState('')
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    batchService
      .getAll()
      .then((r) => {
        const list = r.data?.data || []
        setBatches(list)
        if (list.length > 0) setBatchId(list[0]._id)
      })
      .catch(() => toast.error('Failed to load batches'))
  }, [])

  const loadStudents = useCallback(async () => {
    if (!batchId) return
    try {
      const r = await batchService.getStudents(batchId)
      const raw = r.data?.data || []
      const normalized = raw
        .map((item) => {
          const stu = item.student && typeof item.student === 'object' ? item.student : item
          if (!stu?._id) return null
          return {
            _id: stu._id,
            name: stu.name || 'Student',
            studentId: stu.studentId || '—',
            email: stu.email || '—',
            isActive: stu.isActive !== false,
            enrollmentDate: item.enrollmentDate,
          }
        })
        .filter(Boolean)
      setStudents(normalized)
      setError('')
    } catch {
      setError('Failed to load student roster. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [batchId])

  useEffect(() => {
    if (!batchId) return
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        setLoading(true)
        loadStudents()
      }
    })
    return () => { active = false }
  }, [batchId, loadStudents])

  const filtered = students.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase())
  )

  const columns = [
    {
      key: 'idx',
      label: '#',
      className: 'text-gray-400 text-xs tabular-nums w-10',
      render: (_, idx) => idx + 1,
    },
    {
      key: 'name',
      label: 'Student',
      render: (s) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-semibold text-xs flex-shrink-0">
            {s.name[0]?.toUpperCase() || 'S'}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-gray-900 truncate">{s.name}</p>
            <p className="text-xs text-gray-500 sm:hidden font-mono">{s.studentId}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'studentId',
      label: 'Student ID',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell font-mono text-xs text-gray-600',
    },
    {
      key: 'email',
      label: 'Email',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-600',
    },
    {
      key: 'status',
      label: 'Status',
      render: (s) => <StatusBadge status={s.isActive ? 'active' : 'inactive'} />,
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="My Students"
        description="Searchable student directory across your assigned batches."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'My Students' }]}
      />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            aria-label="Select batch"
            className="input-field sm:w-64"
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
          >
            <option value="">Select Batch</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name} ({b.batchCode})
              </option>
            ))}
          </select>
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search by name, Student ID, or email..."
              ariaLabel="Search students"
            />
          </div>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          loadStudents()
        }}
        emptyState={{
          icon: GraduationCap,
          title: batchId ? 'No students found' : 'Select a batch',
          description: batchId
            ? 'No students match your search in this batch.'
            : 'Choose a batch above to view enrolled students.',
        }}
        mobileRender={(s) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 text-sm truncate">{s.name}</p>
              <p className="text-xs font-mono text-gray-500">{s.studentId}</p>
              <p className="text-xs text-gray-500 truncate">{s.email}</p>
            </div>
            <StatusBadge status={s.isActive ? 'active' : 'inactive'} />
          </div>
        )}
      />
    </div>
  )
}
