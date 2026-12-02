import { useState, useEffect, useCallback } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { financeService } from '../../../services'
import {
  PageHeader, StatsCard, Card, Modal, ConfirmDialog, StatusBadge,
  Button, Input, Select, LoadingSkeleton, ErrorState, EmptyState
} from '../../../components/ui'
import { useForm } from 'react-hook-form'
import {
  Plus, CreditCard, TrendingUp, TrendingDown, AlertCircle,
  Wallet, Trash2, CheckCircle2, Layers, BookOpenCheck
} from 'lucide-react'
import toast from 'react-hot-toast'

const VERTICAL_NAV = [
  { label: 'Coaching', path: '/admin/finance/coaching' },
  { label: 'Online Learning', path: '/admin/finance/online-learning' },
  { label: 'Guest Lecture', path: '/admin/finance/guest-lecture' },
  { label: 'Client Projects', path: '/admin/finance/client-projects' },
  { label: 'Video Media', path: '/admin/finance/video-media' },
  { label: 'Others', path: '/admin/finance/others' },
]

const BRANCH_DESCRIPTIONS = {
  Coaching: 'Offline Coaching fee structures, student fee assignments, collections, receipts, and classroom expenses.',
  'Online Learning': 'Online course sales, digital cohorts, platform subscriptions, and online delivery costs.',
  'Guest Lecture': 'School & college guest lecture engagements, workshop honorariums, and travel expenses.',
  'Client Project': 'Software/web client projects, milestones, pending client receivables, and project costs.',
  'Video Media': 'Video production shoots, editing contracts, studio expenses, and media deliverables.',
  Others: 'Miscellaneous institute income, rent, electricity, salaries, hardware, and general overhead.',
}

const EXPENSE_CATEGORIES = [
  'Rent', 'Electricity Bill', 'Internet Bill', 'Teacher Salary', 'Staff Salary',
  'Marketing & Advertising', 'Software & Subscriptions', 'Computer & Hardware',
  'Stationery', 'Furniture', 'Maintenance', 'Travelling', 'Refreshments',
  'Student Events', 'Other Expenses',
]

export default function BranchFinancePage({ branch = 'Coaching' }) {
  const navigate = useNavigate()
  const [projects, setProjects] = useState([])
  const [expenses, setExpenses] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [projectModal, setProjectModal] = useState(false)
  const [payModal, setPayModal] = useState({ open: false, project: null })
  const [expenseModal, setExpenseModal] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const projectForm = useForm({ defaultValues: { paymentMode: 'Bank Transfer', receivedAmount: 0 } })
  const payForm = useForm({ defaultValues: { paymentMode: 'UPI' } })
  const expenseForm = useForm({ defaultValues: { category: 'Other Expenses', paymentMode: 'Cash' } })

  const loadData = useCallback(async () => {
    try {
      const [dashRes, projRes, expRes] = await Promise.all([
        financeService.getDashboardStats(),
        financeService.getBranchProjects({ branch }),
        financeService.getAllExpenses({ branch, limit: 50 }),
      ])
      setStats(dashRes.data?.data)
      setProjects(projRes.data?.data || [])
      setExpenses(expRes.data?.data?.expenses || [])
      setError('')
    } catch {
      setError(`Failed to load ${branch} finance data. Please retry.`)
    } finally {
      setLoading(false)
    }
  }, [branch])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        setLoading(true)
        loadData()
      }
    })
    return () => { active = false }
  }, [loadData])

  const branchSummary = stats?.branchBreakdown?.find((b) => b.branch === branch) || {
    revenue: 0,
    expense: 0,
    pending: 0,
    net: 0,
  }

  const onCreateProject = async (data) => {
    setSubmitting(true)
    try {
      await financeService.createBranchProject({
        ...data,
        branch,
        agreedAmount: Number(data.agreedAmount),
        receivedAmount: Number(data.receivedAmount || 0),
      })
      toast.success(`${branch} entry added!`)
      setProjectModal(false)
      projectForm.reset({ paymentMode: 'Bank Transfer', receivedAmount: 0 })
      setLoading(true)
      loadData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save entry')
    } finally {
      setSubmitting(false)
    }
  }

  const onReceivePayment = async (data) => {
    setSubmitting(true)
    try {
      await financeService.recordBranchPayment(payModal.project._id, {
        amount: Number(data.amount),
        paymentMode: data.paymentMode,
        notes: data.notes,
      })
      toast.success('Payment recorded in Passbook Ledger!')
      setPayModal({ open: false, project: null })
      payForm.reset({ paymentMode: 'UPI' })
      setLoading(true)
      loadData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment')
    } finally {
      setSubmitting(false)
    }
  }

  const onCreateExpense = async (data) => {
    setSubmitting(true)
    try {
      await financeService.createExpense({
        ...data,
        branch,
        amount: Number(data.amount),
      })
      toast.success(`${branch} expense recorded!`)
      setExpenseModal(false)
      expenseForm.reset({ category: 'Other Expenses', paymentMode: 'Cash' })
      setLoading(true)
      loadData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save expense')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setSubmitting(true)
    try {
      if (confirmDelete.type === 'project') {
        await financeService.deleteBranchProject(confirmDelete.id)
      } else {
        await financeService.deleteExpense(confirmDelete.id)
      }
      toast.success('Deleted')
      setConfirmDelete(null)
      setLoading(true)
      loadData()
    } catch {
      toast.error('Failed to delete')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={`${branch} — Business Vertical`}
        description={BRANCH_DESCRIPTIONS[branch]}
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'Finance', to: '/admin/finance' },
          { label: branch },
        ]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={BookOpenCheck}
              onClick={() => navigate(`/admin/finance/ledger?branch=${encodeURIComponent(branch)}`)}
            >
              Vertical Passbook
            </Button>
            <Button variant="secondary" size="sm" leftIcon={TrendingDown} onClick={() => setExpenseModal(true)}>
              Log Expense
            </Button>
            <Button variant="primary" size="sm" leftIcon={Plus} onClick={() => setProjectModal(true)}>
              {branch === 'Coaching' ? 'Misc Entry' : `New ${branch}`}
            </Button>
          </>
        }
      />

      {/* Unified Business Vertical Switcher */}
      <nav aria-label="Business verticals" className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {VERTICAL_NAV.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border ${
                isActive
                  ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={4} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadData()
          }}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard
              title="Vertical Revenue"
              value={`₹${branchSummary.revenue.toLocaleString('en-IN')}`}
              icon={TrendingUp}
              color="green"
            />
            <StatsCard
              title="Vertical Expenses"
              value={`₹${branchSummary.expense.toLocaleString('en-IN')}`}
              icon={TrendingDown}
              color="red"
            />
            <StatsCard
              title="Pending Receivable"
              value={`₹${branchSummary.pending.toLocaleString('en-IN')}`}
              icon={AlertCircle}
              color="orange"
            />
            <StatsCard
              title="Net Vertical Fund"
              value={`₹${branchSummary.net.toLocaleString('en-IN')}`}
              icon={Wallet}
              color={branchSummary.net >= 0 ? 'purple' : 'red'}
            />
          </div>

          {branch === 'Coaching' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Link to="/admin/finance/collect" className="card p-4 hover:border-primary-400 transition-colors flex items-center gap-3 bg-primary-50/40">
                <CreditCard className="w-5 h-5 text-primary-600" />
                <div><p className="font-semibold text-gray-900 text-sm">Fee Collection Counter</p><p className="text-xs text-gray-500">Collect fees &amp; print receipt</p></div>
              </Link>
              <Link to="/admin/finance/students" className="card p-4 hover:border-primary-400 transition-colors flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <div><p className="font-semibold text-gray-900 text-sm">Student Fee Ledger</p><p className="text-xs text-gray-500">Assign fees &amp; installments</p></div>
              </Link>
              <Link to="/admin/finance/pending" className="card p-4 hover:border-primary-400 transition-colors flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600" />
                <div><p className="font-semibold text-gray-900 text-sm">Pending &amp; Overdue</p><p className="text-xs text-gray-500">Track unpaid student dues</p></div>
              </Link>
              <Link to="/admin/finance/structures" className="card p-4 hover:border-primary-400 transition-colors flex items-center gap-3">
                <Layers className="w-5 h-5 text-indigo-600" />
                <div><p className="font-semibold text-gray-900 text-sm">Fee Structures</p><p className="text-xs text-gray-500">Course fee templates</p></div>
              </Link>
            </div>
          )}

          {/* Branch Projects / Revenue Deals Table */}
          <Card
            noPadding
            title={branch === 'Coaching' ? 'Additional Coaching Engagements / Misc Income' : `${branch} Projects & Receivables`}
            subtitle={`${projects.length} record${projects.length !== 1 ? 's' : ''}`}
          >
            {projects.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title={`No ${branch} entries yet`}
                description="Record deals, contracts, or milestone receivables for this vertical."
                action={`New ${branch} Entry`}
                onAction={() => setProjectModal(true)}
                compact
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="table-header">Title / Engagement</th>
                      <th className="table-header hidden sm:table-cell">Client / Party</th>
                      <th className="table-header text-right">Agreed (₹)</th>
                      <th className="table-header text-right">Received (₹)</th>
                      <th className="table-header text-right">Pending (₹)</th>
                      <th className="table-header">Status</th>
                      <th className="table-header text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {projects.map((p) => (
                      <tr key={p._id} className="hover:bg-gray-50/50">
                        <td className="table-cell">
                          <p className="font-semibold text-gray-900">{p.title}</p>
                          <p className="text-xs text-gray-500 tabular-nums">
                            {new Date(p.projectDate).toLocaleDateString('en-IN')}
                          </p>
                        </td>
                        <td className="table-cell hidden sm:table-cell text-gray-600">{p.partyName || '—'}</td>
                        <td className="table-cell text-right font-medium tabular-nums">₹{p.agreedAmount?.toLocaleString('en-IN')}</td>
                        <td className="table-cell text-right font-semibold text-emerald-700 tabular-nums">₹{p.receivedAmount?.toLocaleString('en-IN')}</td>
                        <td className="table-cell text-right font-semibold text-amber-700 tabular-nums">₹{p.pendingAmount?.toLocaleString('en-IN')}</td>
                        <td className="table-cell"><StatusBadge status={p.status} /></td>
                        <td className="table-cell text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {p.pendingAmount > 0 && (
                              <Button
                                variant="primary"
                                size="xs"
                                onClick={() => {
                                  payForm.reset({ amount: p.pendingAmount, paymentMode: 'UPI' })
                                  setPayModal({ open: true, project: p })
                                }}
                              >
                                Receive
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ type: 'project', id: p._id })}
                              aria-label={`Delete ${p.title}`}
                              className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Branch Expenses Table */}
          <Card noPadding title={`${branch} Expenses`} subtitle={`${expenses.length} item${expenses.length !== 1 ? 's' : ''}`}>
            {expenses.length === 0 ? (
              <EmptyState
                icon={TrendingDown}
                title={`No ${branch} expenses logged`}
                description="Expenses recorded under this vertical will appear here."
                compact
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="table-header">Date</th>
                      <th className="table-header">Expense Title</th>
                      <th className="table-header hidden sm:table-cell">Category</th>
                      <th className="table-header hidden md:table-cell">Paid To / Mode</th>
                      <th className="table-header text-right">Amount (₹)</th>
                      <th className="table-header text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {expenses.map((exp) => (
                      <tr key={exp._id} className="hover:bg-gray-50/50">
                        <td className="table-cell text-xs text-gray-500 tabular-nums">
                          {new Date(exp.expenseDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="table-cell font-medium text-gray-900">{exp.title}</td>
                        <td className="table-cell hidden sm:table-cell text-xs text-gray-600">{exp.category}</td>
                        <td className="table-cell hidden md:table-cell text-xs text-gray-500">
                          {exp.paidTo || '—'} ({exp.paymentMode})
                        </td>
                        <td className="table-cell text-right font-bold text-rose-600 tabular-nums">
                          -₹{exp.amount?.toLocaleString('en-IN')}
                        </td>
                        <td className="table-cell text-right">
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ type: 'expense', id: exp._id })}
                            aria-label={`Delete ${exp.title}`}
                            className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Add Branch Entry Modal */}
      <Modal isOpen={projectModal} onClose={() => setProjectModal(false)} title={`New ${branch} Entry`}>
        <form onSubmit={projectForm.handleSubmit(onCreateProject)} className="space-y-4">
          <Input
            label="Title / Description"
            required
            placeholder={`e.g. ${branch} deliverable or engagement`}
            {...projectForm.register('title', { required: 'Title is required' })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Client / School / Party" placeholder="Name" {...projectForm.register('partyName')} />
            <Input label="Date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} {...projectForm.register('projectDate')} />
            <Input
              label="Total Agreed (₹)"
              type="number"
              min="0"
              required
              {...projectForm.register('agreedAmount', { required: 'Amount is required' })}
            />
            <Input label="Received Now (₹)" type="number" min="0" defaultValue={0} {...projectForm.register('receivedAmount')} />
            <Select label="Payment Mode" {...projectForm.register('paymentMode')}>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
            </Select>
            <Input label="Due Date (Optional)" type="date" {...projectForm.register('dueDate')} />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setProjectModal(false)} className="flex-1">Cancel</Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">Save Entry</Button>
          </div>
        </form>
      </Modal>

      {/* Receive Payment Modal */}
      <Modal
        isOpen={payModal.open}
        onClose={() => setPayModal({ open: false, project: null })}
        title={`Receive Payment — ${payModal.project?.title || ''}`}
      >
        <form onSubmit={payForm.handleSubmit(onReceivePayment)} className="space-y-4">
          <p className="text-xs text-gray-500">
            Pending Balance:{' '}
            <strong className="text-amber-700 tabular-nums">
              ₹{payModal.project?.pendingAmount?.toLocaleString('en-IN')}
            </strong>
          </p>
          <Input
            label="Amount Received (₹)"
            type="number"
            min="1"
            max={payModal.project?.pendingAmount}
            required
            {...payForm.register('amount', { required: 'Amount is required' })}
          />
          <Select label="Payment Mode" {...payForm.register('paymentMode')}>
            <option value="UPI">UPI</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cash">Cash</option>
            <option value="Card">Card</option>
          </Select>
          <Input label="Notes" placeholder="Reference / UTR / remarks" {...payForm.register('notes')} />
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setPayModal({ open: false, project: null })} className="flex-1">Cancel</Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">Record Payment</Button>
          </div>
        </form>
      </Modal>

      {/* Log Branch Expense Modal */}
      <Modal isOpen={expenseModal} onClose={() => setExpenseModal(false)} title={`Log ${branch} Expense`}>
        <form onSubmit={expenseForm.handleSubmit(onCreateExpense)} className="space-y-4">
          <Input
            label="Expense Title"
            required
            placeholder="e.g. Camera rental / Electricity / Salary"
            {...expenseForm.register('title', { required: 'Title is required' })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" required {...expenseForm.register('category')}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Input
              label="Amount (₹)"
              type="number"
              min="1"
              required
              {...expenseForm.register('amount', { required: 'Amount is required' })}
            />
            <Select label="Payment Mode" {...expenseForm.register('paymentMode')}>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Card">Card</option>
            </Select>
            <Input label="Paid To" placeholder="Vendor / Staff" {...expenseForm.register('paidTo')} />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setExpenseModal(false)} className="flex-1">Cancel</Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">Save Expense</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={submitting}
        title="Delete Record"
        message="Remove this financial entry?"
        confirmLabel="Delete"
      />
    </div>
  )
}
