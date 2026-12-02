import { useState, useEffect, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { attemptService, testService } from '../../services'
import {
  PageHeader, Card, StatsCard, DataTable, StatusBadge, EmptyState
} from '../../components/ui'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Award, TrendingUp, TrendingDown, CheckCircle2, BarChart2 } from 'lucide-react'

export default function StudentResultsPage() {
  const loc = useLocation()
  const params = new URLSearchParams(loc.search)
  const initTestId = params.get('testId') || ''
  const [tests, setTests] = useState([])
  const [testId, setTestId] = useState(initTestId)
  const [attempts, setAttempts] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    testService.getAll({}).then((r) => setTests(r.data?.data || [])).catch(() => {})
  }, [])

  const loadAttempts = useCallback(async () => {
    if (!testId) return
    try {
      const r = await attemptService.getAllAttempts(testId)
      setAttempts(r.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load test results. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [testId])

  useEffect(() => {
    if (!testId) return
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        setLoading(true)
        loadAttempts()
      }
    })
    return () => { active = false }
  }, [testId, loadAttempts])

  const avg = attempts.length > 0 ? Math.round(attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length) : 0
  const highest = attempts.length > 0 ? Math.max(...attempts.map((a) => a.percentage)) : 0
  const lowest = attempts.length > 0 ? Math.min(...attempts.map((a) => a.percentage)) : 0
  const passed = attempts.filter((a) => a.isPassed).length
  const passRate = attempts.length > 0 ? Math.round((passed / attempts.length) * 100) : 0

  const chartData = attempts.map((a) => ({
    name: a.student?.name?.split(' ')[0] || 'Student',
    score: Math.round(a.percentage),
  }))

  const columns = [
    {
      key: 'student',
      label: 'Student',
      render: (a) => (
        <div>
          <p className="font-medium text-gray-900">{a.student?.name}</p>
          <p className="text-xs font-mono text-gray-500">{a.student?.studentId}</p>
        </div>
      ),
    },
    {
      key: 'marks',
      label: 'Marks',
      className: 'font-medium tabular-nums',
      render: (a) => `${a.obtainedMarks} / ${a.totalMarks}`,
    },
    {
      key: 'percentage',
      label: 'Percentage',
      className: 'font-bold text-gray-900 tabular-nums',
      render: (a) => `${a.percentage?.toFixed(1)}%`,
    },
    {
      key: 'status',
      label: 'Result',
      render: (a) => (
        <StatusBadge status={a.isPassed ? 'paid' : 'overdue'} label={a.isPassed ? 'Pass' : 'Fail'} />
      ),
    },
    {
      key: 'submitTime',
      label: 'Submitted',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-xs text-gray-500 tabular-nums',
      render: (a) => (a.submitTime ? new Date(a.submitTime).toLocaleString('en-IN') : '—'),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Student Results"
        description="Analyze batch performance, pass rates, and individual test attempts."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'Student Results' }]}
      />

      <Card className="p-4">
        <select
          aria-label="Select test"
          className="input-field w-full max-w-md"
          value={testId}
          onChange={(e) => setTestId(e.target.value)}
        >
          <option value="">Select a test...</option>
          {tests.map((t) => (
            <option key={t._id} value={t._id}>{t.title}</option>
          ))}
        </select>
      </Card>

      {testId && attempts.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard title="Average Score" value={`${avg}%`} icon={Award} color="blue" />
            <StatsCard title="Highest Score" value={`${highest.toFixed(0)}%`} icon={TrendingUp} color="green" />
            <StatsCard title="Lowest Score" value={`${lowest.toFixed(0)}%`} icon={TrendingDown} color="red" />
            <StatsCard title="Pass Rate" value={`${passRate}%`} icon={CheckCircle2} color="purple" />
          </div>

          <Card title="Score Distribution" subtitle="Student percentage breakdown">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} domain={[0, 100]} unit="%" />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Bar dataKey="score" name="Score" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}

      {!testId ? (
        <Card>
          <EmptyState
            icon={BarChart2}
            title="Select a test to view results"
            description="Choose an MCQ test from the dropdown above to view analytics and attempts."
          />
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={attempts}
          loading={loading}
          error={error}
          onRetry={() => {
            setLoading(true)
            loadAttempts()
          }}
          emptyState={{
            icon: Award,
            title: 'No attempts submitted yet',
            description: 'Student scores will appear here once they submit this test.',
          }}
          mobileRender={(a) => (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-gray-900 text-sm">{a.student?.name}</p>
                <p className="text-xs text-gray-500 tabular-nums">
                  {a.obtainedMarks} / {a.totalMarks} ({a.percentage?.toFixed(1)}%)
                </p>
              </div>
              <StatusBadge status={a.isPassed ? 'paid' : 'overdue'} label={a.isPassed ? 'Pass' : 'Fail'} />
            </div>
          )}
        />
      )}
    </div>
  )
}
