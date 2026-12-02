import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { attemptService } from '../../services'
import {
  PageHeader, StatsCard, Card, StatusBadge, Button,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { Award, CheckCircle2, XCircle, ChevronRight, BarChart2, Clock } from 'lucide-react'

export default function StudentResultsHistoryPage() {
  const navigate = useNavigate()
  const [attempts, setAttempts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadResults = useCallback(async () => {
    try {
      const res = await attemptService.getMyAttempts()
      const list = (res.data?.data || []).filter((a) => a.status !== 'in-progress')
      setAttempts(list)
      setError('')
    } catch {
      setError('Failed to load your test results. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadResults()
    })
    return () => { active = false }
  }, [loadResults])

  const totalAttempts = attempts.length
  const publishedAttempts = attempts.filter((a) => a.test?.isResultPublished)
  const passedCount = publishedAttempts.filter((a) => a.isPassed).length
  const avgPct =
    publishedAttempts.length > 0
      ? Math.round(publishedAttempts.reduce((sum, a) => sum + (a.percentage || 0), 0) / publishedAttempts.length)
      : null

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="My Test Results"
        description="Review your examination performance, scores, and detailed answer keys once published."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'My Results' }]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard title="Tests Completed" value={totalAttempts} icon={BarChart2} color="purple" />
        <StatsCard title="Tests Passed" value={publishedAttempts.length > 0 ? passedCount : 'Pending'} icon={CheckCircle2} color="green" />
        <StatsCard title="Average Score" value={avgPct !== null ? `${avgPct}%` : 'Pending'} icon={Award} color="blue" />
      </div>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadResults()
          }}
        />
      ) : attempts.length === 0 ? (
        <Card>
          <EmptyState
            icon={Award}
            title="No test attempts yet"
            description="Take an active test from the Online Tests section to see your results here."
            action="Go to Online Tests"
            onAction={() => navigate('/student/tests')}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {attempts.map((a) => {
            const isPublished = Boolean(a.test?.isResultPublished)
            return (
              <Card key={a._id} className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    !isPublished
                      ? 'bg-amber-50 text-amber-600'
                      : a.isPassed
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {!isPublished ? <Clock className="w-5 h-5" /> : a.isPassed ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate">{a.test?.title || 'Online Test'}</h3>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-gray-500 tabular-nums">
                    {isPublished ? (
                      <>
                        <span>
                          Score: <strong className="text-gray-900">{a.obtainedMarks} / {a.totalMarks}</strong>
                        </span>
                        <span>
                          Percentage: <strong className="text-gray-900">{(a.percentage || 0).toFixed(1)}%</strong>
                        </span>
                      </>
                    ) : (
                      <span className="text-amber-700 font-medium">
                        Submitted — waiting for teacher/admin to publish result
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {a.submitTime ? new Date(a.submitTime).toLocaleString('en-IN') : '—'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {isPublished ? (
                    <StatusBadge status={a.isPassed ? 'paid' : 'overdue'} label={a.isPassed ? 'Pass' : 'Fail'} />
                  ) : (
                    <StatusBadge status="pending" label="Pending Publish" />
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    rightIcon={ChevronRight}
                    onClick={() => navigate(`/student/results/${a._id}`)}
                  >
                    {isPublished ? 'View Breakdown' : 'View Status'}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
