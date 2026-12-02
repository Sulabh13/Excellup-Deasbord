import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { financeService } from '../../../services'
import {
  PageHeader, StatsCard, Card, Button, LoadingSkeleton, ErrorState
} from '../../../components/ui'
import {
  TrendingUp, TrendingDown, CreditCard, Plus, Wallet, AlertCircle,
  GraduationCap, Video, School, Briefcase, Film, BookOpenCheck, ArrowRight
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  Legend, CartesianGrid
} from 'recharts'

const BRANCH_META = [
  { key: 'Coaching', label: 'Coaching', icon: GraduationCap, path: '/admin/finance/coaching', color: 'text-indigo-600', bg: 'bg-indigo-50' },
  { key: 'Online Learning', label: 'Online Learning', icon: Video, path: '/admin/finance/online-learning', color: 'text-primary-600', bg: 'bg-primary-50' },
  { key: 'Guest Lecture', label: 'Guest Lecture', icon: School, path: '/admin/finance/guest-lecture', color: 'text-blue-600', bg: 'bg-blue-50' },
  { key: 'Client Project', label: 'Client Projects', icon: Briefcase, path: '/admin/finance/client-projects', color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { key: 'Video Media', label: 'Video Media', icon: Film, path: '/admin/finance/video-media', color: 'text-rose-600', bg: 'bg-rose-50' },
  { key: 'Others', label: 'Others', icon: Wallet, path: '/admin/finance/others', color: 'text-amber-600', bg: 'bg-amber-50' },
]

export default function FinanceDashboard() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const loadStats = useCallback(async () => {
    try {
      const res = await financeService.getDashboardStats()
      setData(res.data?.data || {})
      setError('')
    } catch {
      setError('Failed to load financial dashboard. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadStats()
    })
    return () => { active = false }
  }, [loadStats, refreshTick])

  if (loading) return <LoadingSkeleton variant="page" />

  if (error && !data) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="Finance Overview" description="Multi-branch cashflow, collections, and expenses" />
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            setRefreshTick((t) => t + 1)
          }}
        />
      </div>
    )
  }

  const { cards = {}, branchRevenue = {}, branchBreakdown = [], monthlyTrend = [] } = data || {}

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Finance Overview"
        description="Consolidated cashflow across Coaching, Online Learning, Guest Lectures, Client Projects, Video Media, and Others."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Finance' }]}
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={BookOpenCheck} onClick={() => navigate('/admin/finance/ledger')}>
              Passbook Ledger
            </Button>
            <Button variant="secondary" size="sm" leftIcon={Plus} onClick={() => navigate('/admin/finance/expenses')}>
              Add Expense
            </Button>
            <Button variant="primary" size="sm" leftIcon={CreditCard} onClick={() => navigate('/admin/finance/collect')}>
              Collect Fee
            </Button>
          </>
        }
      />

      {/* Top 4 Executive Financial KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Revenue"
          value={`₹${(cards.totalRevenue || 0).toLocaleString('en-IN')}`}
          subtitle="Collected across all branches"
          icon={TrendingUp}
          color="green"
          onClick={() => navigate('/admin/finance/ledger')}
        />
        <StatsCard
          title="Total Expenses"
          value={`₹${(cards.totalExpenses || 0).toLocaleString('en-IN')}`}
          subtitle={`This month: ₹${(cards.thisMonthExpense || 0).toLocaleString('en-IN')}`}
          icon={TrendingDown}
          color="red"
          onClick={() => navigate('/admin/finance/expenses')}
        />
        <StatsCard
          title="Pending Dues"
          value={`₹${(cards.totalPendingAmount || 0).toLocaleString('en-IN')}`}
          subtitle="Student dues & receivables"
          icon={AlertCircle}
          color="orange"
          onClick={() => navigate('/admin/finance/pending')}
        />
        <StatsCard
          title="Net In-Fund Balance"
          value={`₹${(cards.inFundAmount || 0).toLocaleString('en-IN')}`}
          subtitle="Revenue minus expenses"
          icon={Wallet}
          color={(cards.inFundAmount || 0) >= 0 ? 'purple' : 'red'}
          onClick={() => navigate('/admin/finance/reports')}
        />
      </section>

      {/* Revenue by Business Vertical */}
      <Card title="Revenue by Business Vertical" subtitle="Select any vertical to manage receivables, milestones, and branch expenses">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BRANCH_META.map((b) => (
            <Link
              key={b.key}
              to={b.path}
              className="rounded-xl border border-gray-200/80 p-4 flex items-center justify-between hover:border-primary-300 hover:bg-gray-50/50 transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-xl ${b.bg} ${b.color} flex items-center justify-center flex-shrink-0`}>
                  <b.icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-500">{b.label}</p>
                  <p className="text-lg font-bold text-gray-900 tabular-nums">
                    ₹{(branchRevenue[b.key] || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-primary-600 group-hover:translate-x-0.5 transition-all" />
            </Link>
          ))}
        </div>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Monthly Revenue vs Expenses" subtitle="Combined inflow vs outflow across all branches (past 6 months)">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={12} tickLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, '']} />
                <Legend iconType="circle" />
                <Bar dataKey="income" name="Total Revenue" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Total Expenses" fill="#F43F5E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Vertical Performance Comparison" subtitle="Revenue, expenses, and pending dues per branch">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchBreakdown} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="branch" stroke="#64748B" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={12} tickLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, '']} />
                <Legend iconType="circle" />
                <Bar dataKey="revenue" name="Revenue" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Quick Coaching Finance Shortcuts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card onClick={() => navigate('/admin/finance/students')} className="p-4 text-center">
          <p className="text-xs text-gray-500">Coaching</p>
          <p className="font-semibold text-gray-900 text-sm mt-0.5">Student Fees</p>
        </Card>
        <Card onClick={() => navigate('/admin/finance/structures')} className="p-4 text-center">
          <p className="text-xs text-gray-500">Templates</p>
          <p className="font-semibold text-gray-900 text-sm mt-0.5">Fee Structures</p>
        </Card>
        <Card onClick={() => navigate('/admin/finance/pending')} className="p-4 text-center">
          <p className="text-xs text-gray-500">Collections</p>
          <p className="font-semibold text-amber-700 text-sm mt-0.5">Pending &amp; Overdue</p>
        </Card>
        <Card onClick={() => navigate('/admin/finance/reports')} className="p-4 text-center">
          <p className="text-xs text-gray-500">Statements</p>
          <p className="font-semibold text-primary-700 text-sm mt-0.5">P&amp;L Reports</p>
        </Card>
      </div>
    </div>
  )
}
