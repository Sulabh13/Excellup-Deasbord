import { useState, useEffect, useCallback } from 'react'
import { financeService } from '../../../services'
import {
  PageHeader, Card, Tabs, Button, StatusBadge, LoadingSkeleton, ErrorState
} from '../../../components/ui'
import { Download, Printer, TrendingDown, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function FinancialReportsPage() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('pnl')

  const loadStats = useCallback(async () => {
    try {
      const res = await financeService.getDashboardStats()
      setStats(res.data?.data || {})
      setError('')
    } catch {
      setError('Failed to load financial statements. Please retry.')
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
  }, [loadStats])

  const downloadCSV = async (type) => {
    try {
      const res = await financeService.exportCSV(type)
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `excellup-${type}-report.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`${type} CSV report downloaded!`)
    } catch {
      toast.error('Failed to export CSV')
    }
  }

  if (loading) return <LoadingSkeleton variant="page" />

  if (error && !stats) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="Financial Reports & Statements" description="Profit & loss, course revenue, and CSV exports" />
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadStats()
          }}
        />
      </div>
    )
  }

  const { cards = {}, monthlyTrend = [], courseWise = [] } = stats || {}

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Financial Reports & Statements"
        description="Download official accounting statements, student fee ledgers, and profit & loss sheets."
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'Finance', to: '/admin/finance' },
          { label: 'Financial Reports' },
        ]}
        actions={
          <Button variant="secondary" size="md" leftIcon={Printer} onClick={() => window.print()}>
            Print Statement
          </Button>
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'pnl', label: 'Profit & Loss Statement' },
          { id: 'course', label: 'Course Revenue Breakdown' },
          { id: 'monthly', label: 'Monthly Trends (Past 6 Mos)' },
        ]}
      />

      {/* Export Quick Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center justify-between bg-primary-50/40 border-primary-100">
          <div>
            <p className="font-semibold text-gray-900 text-sm">Student Fees Ledger</p>
            <p className="text-xs text-gray-500">Every student balance &amp; status</p>
          </div>
          <Button variant="primary" size="xs" leftIcon={Download} onClick={() => downloadCSV('student-fees')}>
            CSV
          </Button>
        </Card>

        <Card className="p-4 flex items-center justify-between bg-emerald-50/40 border-emerald-100">
          <div>
            <p className="font-semibold text-gray-900 text-sm">Payment Transactions</p>
            <p className="text-xs text-gray-500">All receipts &amp; modes</p>
          </div>
          <Button variant="secondary" size="xs" leftIcon={Download} onClick={() => downloadCSV('payments')}>
            CSV
          </Button>
        </Card>

        <Card className="p-4 flex items-center justify-between bg-rose-50/40 border-rose-100">
          <div>
            <p className="font-semibold text-gray-900 text-sm">Expenses Statement</p>
            <p className="text-xs text-gray-500">All outflows by category</p>
          </div>
          <Button variant="secondary" size="xs" leftIcon={Download} onClick={() => downloadCSV('expenses')}>
            CSV
          </Button>
        </Card>
      </div>

      {activeTab === 'pnl' && (
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="border-b border-gray-100 pb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Excellup Coding Classes — Profit &amp; Loss Statement</h2>
              <p className="text-xs text-gray-500">Balaghat, Madhya Pradesh • Cumulative Cashflow Position</p>
            </div>
            <StatusBadge
              status={(cards.netProfit ?? 0) >= 0 ? 'paid' : 'overdue'}
              label={(cards.netProfit ?? 0) >= 0 ? 'Status: Profitable' : 'Status: Deficit'}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-emerald-200 rounded-xl p-5 bg-emerald-50/20 space-y-3">
              <h3 className="font-semibold text-emerald-800 text-base flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" /> Total Inflows (Collected Cash)
              </h3>
              <div className="space-y-2 text-sm divide-y divide-emerald-100">
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">Student Course Fees Collected</span>
                  <span className="font-bold text-gray-900 tabular-nums">₹{(cards.totalFeesCollected || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">Today&apos;s Inflow</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">₹{(cards.todayCollection || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">This Month&apos;s Inflow</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">₹{(cards.thisMonthCollection || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pt-3 font-bold text-base text-emerald-900 border-t-2 border-emerald-200">
                  <span>Gross Cash Inflow</span>
                  <span className="tabular-nums">₹{(cards.netIncome || cards.totalRevenue || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <div className="border border-rose-200 rounded-xl p-5 bg-rose-50/20 space-y-3">
              <h3 className="font-semibold text-rose-800 text-base flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-rose-600" aria-hidden="true" /> Total Outflows (Expenditures)
              </h3>
              <div className="space-y-2 text-sm divide-y divide-rose-100">
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">Total Recorded Expenses</span>
                  <span className="font-bold text-gray-900 tabular-nums">₹{(cards.totalExpenses || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">This Month&apos;s Expenses</span>
                  <span className="font-semibold text-rose-700 tabular-nums">₹{(cards.thisMonthExpense || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">Pending Dues (Receivable)</span>
                  <span className="font-semibold text-amber-700 tabular-nums">₹{(cards.totalPendingAmount || cards.totalPendingFees || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pt-3 font-bold text-base text-rose-900 border-t-2 border-rose-200">
                  <span>Total Institute Outflow</span>
                  <span className="tabular-nums">₹{(cards.totalExpenses || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>

          <div
            className={`p-6 rounded-xl text-center border-2 ${
              (cards.netProfit ?? cards.inFundAmount ?? 0) >= 0
                ? 'bg-emerald-50/60 border-emerald-300'
                : 'bg-rose-50 border-rose-300'
            }`}
          >
            <p className="text-xs uppercase font-bold text-gray-500 tracking-wider">Net Institute Profit / In-Fund</p>
            <h2
              className={`text-3xl font-black mt-1 tabular-nums ${
                (cards.netProfit ?? cards.inFundAmount ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              ₹{(cards.netProfit ?? cards.inFundAmount ?? 0).toLocaleString('en-IN')}
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Calculated from collected cash receipts minus all recorded expenses.
            </p>
          </div>
        </Card>
      )}

      {activeTab === 'course' && (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="table-header">Course Name</th>
                  <th className="table-header text-center">Enrolled Students</th>
                  <th className="table-header text-right">Collected (₹)</th>
                  <th className="table-header text-right">Pending Dues (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {courseWise.map((cw, i) => (
                  <tr key={i} className="hover:bg-gray-50/50">
                    <td className="table-cell font-semibold text-gray-900">{cw.courseName}</td>
                    <td className="table-cell text-center tabular-nums">{cw.studentsCount} students</td>
                    <td className="table-cell text-right font-bold text-emerald-700 tabular-nums">
                      ₹{cw.collected?.toLocaleString('en-IN')}
                    </td>
                    <td className="table-cell text-right font-bold text-rose-600 tabular-nums">
                      ₹{cw.pending?.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'monthly' && (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="table-header">Month</th>
                  <th className="table-header text-right">Inflows (₹)</th>
                  <th className="table-header text-right">Expenses (₹)</th>
                  <th className="table-header text-right">Net Profit / Loss (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {monthlyTrend.map((m, i) => (
                  <tr key={i} className="hover:bg-gray-50/50">
                    <td className="table-cell font-semibold text-gray-900">{m.month}</td>
                    <td className="table-cell text-right text-emerald-700 font-bold tabular-nums">
                      ₹{m.income?.toLocaleString('en-IN')}
                    </td>
                    <td className="table-cell text-right text-rose-600 font-bold tabular-nums">
                      ₹{m.expense?.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`table-cell text-right font-bold tabular-nums ${
                        m.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      ₹{m.profit?.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
