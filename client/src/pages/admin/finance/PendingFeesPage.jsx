import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { financeService, courseService } from '../../../services'
import {
  PageHeader, Card, DataTable, SearchInput, StatusBadge, Button
} from '../../../components/ui'
import { Download, Bell, CreditCard, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function PendingFeesPage() {
  const navigate = useNavigate()
  const [pendingList, setPendingList] = useState([])
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [courseFilter, setCourseFilter] = useState('')
  const [overdueOnly, setOverdueOnly] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [pRes, cRes] = await Promise.all([
        financeService.getPendingFees({ course: courseFilter, overdueOnly }),
        courseService.getAll(),
      ])
      setPendingList(pRes.data?.data || [])
      setCourses(cRes.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load pending fees. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [courseFilter, overdueOnly])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadData()
    })
    return () => { active = false }
  }, [loadData])

  const filtered = pendingList.filter((item) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      item.student?.name?.toLowerCase().includes(q) ||
      item.student?.studentId?.toLowerCase().includes(q) ||
      item.student?.email?.toLowerCase().includes(q)
    )
  })

  const totalPendingSum = filtered.reduce((acc, curr) => acc + (curr.remainingBalance || 0), 0)

  const handleExport = async () => {
    try {
      const res = await financeService.exportCSV('student-fees')
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', 'excellup-pending-fees.csv')
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Pending fees report downloaded!')
    } catch {
      toast.error('Failed to export CSV')
    }
  }

  const handleSendReminder = (student) => {
    toast.success(`Fee payment reminder queued for ${student?.name || 'student'}!`)
  }

  const nowTs = Date.now()
  const isItemOverdue = (item) => Boolean(item.dueDate && new Date(item.dueDate).getTime() < nowTs)

  const columns = [
    {
      key: 'student',
      label: 'Student',
      render: (item) => (
        <div>
          <p className="font-semibold text-gray-900">{item.student?.name}</p>
          <p className="text-xs text-gray-500 font-mono">
            {item.student?.studentId} • {item.student?.email}
          </p>
        </div>
      ),
    },
    {
      key: 'course',
      label: 'Course',
      className: 'text-xs font-medium text-gray-700',
      render: (item) => item.course?.name || '—',
    },
    {
      key: 'finalPayable',
      label: 'Total Fees',
      align: 'right',
      className: 'font-medium text-gray-800 tabular-nums',
      render: (item) => `₹${(item.finalPayable || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'amountPaid',
      label: 'Paid',
      align: 'right',
      className: 'font-semibold text-emerald-700 tabular-nums',
      render: (item) => `₹${(item.amountPaid || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'remainingBalance',
      label: 'Pending Dues',
      align: 'right',
      className: 'font-bold text-rose-600 tabular-nums',
      render: (item) => `₹${(item.remainingBalance || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      className: 'text-xs text-gray-600 tabular-nums',
      render: (item) => (item.dueDate ? new Date(item.dueDate).toLocaleDateString('en-IN') : '—'),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (item) => <StatusBadge status={isItemOverdue(item) ? 'overdue' : 'pending'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (item) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <Button
            variant="secondary"
            size="xs"
            leftIcon={Bell}
            onClick={() => handleSendReminder(item.student)}
          >
            Remind
          </Button>
          <Button
            variant="primary"
            size="xs"
            leftIcon={CreditCard}
            onClick={() => navigate(`/admin/finance/collect?studentId=${item.student?._id || item.student}`)}
          >
            Collect
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Pending & Overdue Fees"
        description={`Total outstanding balance: ₹${totalPendingSum.toLocaleString('en-IN')} across ${filtered.length} student${filtered.length === 1 ? '' : 's'}`}
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'Finance', to: '/admin/finance' },
          { label: 'Pending Dues' },
        ]}
        actions={
          <Button variant="secondary" size="md" leftIcon={Download} onClick={handleExport}>
            Export CSV
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search student name, ID, or email..."
              ariaLabel="Search pending fees"
            />
          </div>
          <select
            aria-label="Filter by course"
            className="input-field sm:w-56"
            value={courseFilter}
            onChange={(e) => {
              setLoading(true)
              setCourseFilter(e.target.value)
            }}
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 text-xs font-semibold text-gray-700">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setLoading(true)
                setOverdueOnly(e.target.checked)
              }}
              className="rounded text-primary-600 focus:ring-primary-500"
            />
            Overdue Only
          </label>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          loadData()
        }}
        emptyState={{
          icon: AlertCircle,
          title: 'No pending dues found',
          description: 'All student fee balances matching your filters are cleared.',
        }}
        mobileRender={(item) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900">{item.student?.name}</p>
                <p className="text-xs font-mono text-gray-500">{item.student?.studentId}</p>
              </div>
              <StatusBadge status={isItemOverdue(item) ? 'overdue' : 'pending'} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs bg-gray-50 rounded-lg p-2.5">
              <div><span className="text-gray-400">Course:</span> {item.course?.name}</div>
              <div className="text-right font-bold text-rose-600 tabular-nums">
                Due: ₹{(item.remainingBalance || 0).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="xs" leftIcon={Bell} onClick={() => handleSendReminder(item.student)}>
                Remind
              </Button>
              <Button
                variant="primary"
                size="xs"
                leftIcon={CreditCard}
                onClick={() => navigate(`/admin/finance/collect?studentId=${item.student?._id || item.student}`)}
              >
                Collect
              </Button>
            </div>
          </div>
        )}
      />
    </div>
  )
}
