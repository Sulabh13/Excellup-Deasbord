import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { testService, attemptService } from '../../services'
import {
  PageHeader, Card, Tabs, StatusBadge, Button,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { TestTube2, Clock, Award, ChevronRight, CheckCircle2 } from 'lucide-react'

export default function OnlineTestsPage() {
  const navigate = useNavigate()
  const [tests, setTests] = useState([])
  const [myAttempts, setMyAttempts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('active')
  const [nowMs, setNowMs] = useState(() => Date.now())

  const loadTests = useCallback(async () => {
    try {
      const [tRes, aRes] = await Promise.all([testService.getAll({}), attemptService.getMyAttempts({})])
      setTests(tRes.data?.data || [])
      setMyAttempts(aRes.data?.data || [])
      setNowMs(Date.now())
      setError('')
    } catch {
      setError('Failed to load online tests. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadTests()
    })
    return () => { active = false }
  }, [loadTests])

  const attemptedTestIds = myAttempts
    .filter((a) => a.status !== 'in-progress')
    .map((a) => a.test?._id?.toString())

  const activeTests = tests.filter((t) => {
    if (t.status === 'draft' || t.status === 'completed') return false
    const started = !t.startTime || new Date(t.startTime).getTime() <= nowMs
    const notEnded = !t.endTime || new Date(t.endTime).getTime() >= nowMs
    return (t.status === 'active' || started) && notEnded && started
  })

  const upcomingTests = tests.filter(
    (t) => t.status !== 'draft' && t.startTime && new Date(t.startTime).getTime() > nowMs
  )
  const completedAttempts = myAttempts.filter((a) => a.status !== 'in-progress')

  const getAttemptForTest = (testId) =>
    myAttempts.find((a) => a.test?._id?.toString() === testId.toString())

  const formatDuration = (mins) =>
    mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`

  const currentList =
    activeTab === 'active'
      ? activeTests
      : activeTab === 'upcoming'
        ? upcomingTests
        : completedAttempts

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Online Tests"
        description="Attempt timed MCQ examinations, review instructions, and check completed scores."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'Online Tests' }]}
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'active', label: 'Active', count: activeTests.length },
          { id: 'upcoming', label: 'Upcoming', count: upcomingTests.length },
          { id: 'completed', label: 'Completed', count: completedAttempts.length },
        ]}
      />

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadTests()
          }}
        />
      ) : currentList.length === 0 ? (
        <Card>
          <EmptyState
            icon={TestTube2}
            title={`No ${activeTab} tests`}
            description="Scheduled or active MCQ assessments for your batch will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {currentList.map((item) => {
            if (activeTab === 'completed') {
              const a = item
              const isPublished = Boolean(a.test?.isResultPublished)
              return (
                <Card key={a._id} className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="w-11 h-11 bg-primary-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-primary-600" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900">{a.test?.title || 'Test'}</h3>
                    {isPublished ? (
                      <div className="flex flex-wrap gap-3 mt-1 text-xs text-gray-500 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Award className="w-3.5 h-3.5" aria-hidden="true" />
                          {a.obtainedMarks}/{a.totalMarks} marks
                        </span>
                        <span>{a.percentage?.toFixed(1)}%</span>
                      </div>
                    ) : (
                      <p className="text-xs text-amber-700 font-medium mt-1">
                        Submitted • Result will appear once published by teacher/admin
                      </p>
                    )}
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
                      {isPublished ? 'View Result' : 'View Status'}
                    </Button>
                  </div>
                </Card>
              )
            }

            const t = item
            const isAttempted = attemptedTestIds.includes(t._id.toString())
            const attempt = getAttemptForTest(t._id)
            const inProgress = myAttempts.find(
              (a) => a.status === 'in-progress' && a.test?._id?.toString() === t._id.toString()
            )
            const isActive = activeTab === 'active'

            return (
              <Card
                key={t._id}
                className={`flex flex-col sm:flex-row sm:items-center gap-4 ${isAttempted ? 'opacity-80' : ''}`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'
                  }`}
                >
                  <TestTube2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900">{t.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">{t.subject?.name || 'General Assessment'}</p>
                  <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-gray-500 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {formatDuration(t.duration)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" aria-hidden="true" /> {t.totalMarks} marks
                    </span>
                    {!isActive && t.startTime && (
                      <span className="text-blue-700 font-medium">
                        {new Date(t.startTime).toLocaleDateString('en-IN')}{' '}
                        {new Date(t.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex-shrink-0">
                  {isActive && !isAttempted && (
                    <Button
                      variant="primary"
                      size="sm"
                      rightIcon={ChevronRight}
                      onClick={() =>
                        navigate(
                          inProgress
                            ? `/student/tests/${t._id}/attempt`
                            : `/student/tests/${t._id}/instructions`
                        )
                      }
                    >
                      {inProgress ? 'Resume Test' : 'Start Test'}
                    </Button>
                  )}
                  {isActive && isAttempted && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/student/results/${attempt._id}`)}
                    >
                      View Result
                    </Button>
                  )}
                  {!isActive && <StatusBadge status="scheduled" />}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
