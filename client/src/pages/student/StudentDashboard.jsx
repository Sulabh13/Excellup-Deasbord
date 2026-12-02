import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { dashboardService, lmsService, financeService } from '../../services'
import { useAuth } from '../../context/AuthContext'
import {
  PageHeader, StatsCard, Card, StatusBadge, Button,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import {
  ClipboardList, TestTube2, FileText, Megaphone,
  Layers, Clock, ArrowRight, PlayCircle, BookOpen,
  CreditCard, Award, AlertCircle
} from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'

const ATTENDANCE_COLORS = ['#10B981', '#EF4444', '#F59E0B']

export default function StudentDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [myCourses, setMyCourses] = useState([])
  const [assignments, setAssignments] = useState([])
  const [feeSummary, setFeeSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const loadDashboard = useCallback(async () => {
    const [dashRes, lmsRes, assignRes, feeRes] = await Promise.allSettled([
      dashboardService.getStudentDashboard(),
      lmsService.getMyLearning(),
      lmsService.getAllAssignments(),
      financeService.getMyFees(),
    ])

    if (dashRes.status === 'fulfilled') {
      setData(dashRes.value.data?.data || {})
      setError('')
    } else {
      setError('Unable to load your learning dashboard. Please try again.')
    }

    if (lmsRes.status === 'fulfilled') {
      setMyCourses(lmsRes.value.data?.data || [])
    }
    if (assignRes.status === 'fulfilled') {
      setAssignments(assignRes.value.data?.data || [])
    }
    if (feeRes.status === 'fulfilled') {
      const fp = feeRes.value.data?.data
      const list = fp?.feeRecords || (fp?.feeRecord ? [fp.feeRecord] : [])
      setFeeSummary(list)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadDashboard()
    })
    return () => { active = false }
  }, [loadDashboard, refreshTick])

  if (loading) return <LoadingSkeleton variant="page" />

  if (error && !data) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="My Learning Dashboard" description="Track your courses, tests, attendance, and fees" />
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

  const profile = data?.profile || {}
  const bp = data?.batchProgress || {}
  const att = data?.attendance || {}
  const latestAttempt = data?.latestAttempt || null
  const learningMode = profile.learningMode || 'offline'
  const isOnlineStudent = learningMode === 'online'

  const pendingAssignments = assignments.filter((a) => !a.mySubmission)
  const primaryCourse = myCourses.find((c) => (c.progressPercent || 0) < 100) || myCourses[0] || null
  const outstandingFees = (feeSummary || []).filter((f) => (f.remainingBalance || 0) > 0)
  const totalOutstanding = outstandingFees.reduce((sum, f) => sum + (f.remainingBalance || 0), 0)

  const pieData = [
    { name: 'Present', value: att.present || 0 },
    { name: 'Absent', value: Math.max(0, (att.total || 0) - (att.present || 0) - (att.late || 0)) },
    { name: 'Late', value: att.late || 0 },
  ].filter((d) => d.value > 0)

  const slideshow = data?.slideshowCourses || []

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={`Hello, ${user?.name || 'Student'}`}
        description={`Student ID: ${user?.studentId || profile?.studentId || '—'} • ${
          bp.courseName || profile?.course?.name || 'Online Learning Track'
        }`}
        badge={
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 border border-primary-200 uppercase">
            {learningMode} Track
          </span>
        }
        actions={
          primaryCourse ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={PlayCircle}
              onClick={() => navigate(`/student/learning/${primaryCourse._id}`)}
            >
              Continue Learning
            </Button>
          ) : (
            <Button variant="primary" size="sm" leftIcon={BookOpen} onClick={() => navigate('/student/learning')}>
              Browse Courses
            </Button>
          )
        }
      />

      {/* Actionable Fee Due Banner (only when student has outstanding balance) */}
      {totalOutstanding > 0 && (
        <div
          role="region"
          aria-label="Fee payment reminder"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3.5"
        >
          <div className="flex items-start sm:items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Fee Balance Due: ₹{totalOutstanding.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-amber-800">
                Review your installment schedule or download payment receipts in My Fees.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="xs" leftIcon={CreditCard} onClick={() => navigate('/student/fees')}>
            View Fees
          </Button>
        </div>
      )}

      {/* Row 1: Hero Learning Focus (Continue LMS Course + Batch Progress) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Continue Learning / Enrolled Course Card */}
        <Card className="lg:col-span-7 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-primary-950 text-white border-none">
          {primaryCourse ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-primary-200">
                  <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" /> Resume Learning
                </span>
                <span className="text-xs font-semibold text-primary-200 tabular-nums">
                  {primaryCourse.completedLectures || 0}/{primaryCourse.totalLectures || 0} lessons
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold text-white line-clamp-1">{primaryCourse.title}</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Instructor: {primaryCourse.teacher?.name || 'Excellup Faculty'}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Course Progress</span>
                  <span className="font-bold text-white tabular-nums">{primaryCourse.progressPercent || 0}%</span>
                </div>
                <div className="w-full h-2.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-400 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, primaryCourse.progressPercent || 0)}%` }}
                  />
                </div>
              </div>

              <div className="pt-1 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  rightIcon={ArrowRight}
                  onClick={() => navigate(`/student/learning/${primaryCourse._id}`)}
                >
                  Open Course Player
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-slate-200 hover:text-white hover:bg-white/10"
                  onClick={() => navigate('/student/learning')}
                >
                  All My Courses ({myCourses.length})
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-primary-200">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> Online Learning Catalog
              </span>
              <div>
                <h2 className="text-xl font-bold text-white">Start Your Next Coding Course</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Explore free &amp; institute-assigned video courses, track lectures, and complete assignments.
                </p>
              </div>
              <Button variant="primary" size="sm" rightIcon={ArrowRight} onClick={() => navigate('/student/learning')}>
                Explore Course Library
              </Button>
            </div>
          )}
        </Card>

        {/* Active Batch / Program Card */}
        <Card
          onClick={() => navigate(isOnlineStudent && !bp.batchName ? '/student/learning' : '/student/batch')}
          className="lg:col-span-5 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary-700 bg-primary-50 px-2.5 py-1 rounded-full uppercase tracking-wide">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                {isOnlineStudent && !bp.batchName ? 'Learning Track' : 'Current Batch'}
              </span>
              <span className="text-xs font-semibold text-primary-600 inline-flex items-center gap-1">
                Details <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>

            <div>
              <h2 className="text-lg font-bold text-gray-900 truncate">
                {bp.batchName || `${bp.enrolledOnlineCount || 0} Enrolled Course(s)`}
              </h2>
              <p className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                <span>Duration: <strong className="text-gray-700">{bp.duration || '6 Months'}</strong></span>
                {bp.courseName && <span>• {bp.courseName}</span>}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-gray-600">Program Progress</span>
              <span className="font-bold text-primary-700 tabular-nums">{bp.progressPercent || 0}%</span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary-600 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, bp.progressPercent || 0)}%` }}
              />
            </div>
            <p className="text-[11px] text-gray-500">
              {bp.batchCode ? `Batch Code: ${bp.batchCode}` : 'Click to inspect schedule and curriculum'}
            </p>
          </div>
        </Card>
      </section>

      {/* Row 2: 4 Core Student KPIs */}
      <section aria-label="Learning metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isOnlineStudent ? (
          <StatsCard
            title="Video Lessons Done"
            value={`${bp.completedLectures || 0}/${bp.totalLectures || 0}`}
            subtitle={`${bp.lmsProgressPercent || 0}% LMS completion`}
            icon={PlayCircle}
            color="purple"
            onClick={() => navigate('/student/learning')}
          />
        ) : (
          <StatsCard
            title="Attendance"
            value={`${att.percentage || 0}%`}
            subtitle={`${att.present || 0} present of ${att.total || 0} days`}
            icon={ClipboardList}
            color="green"
            onClick={() => navigate('/student/attendance')}
          />
        )}
        <StatsCard
          title="Pending Assignments"
          value={pendingAssignments.length}
          subtitle={`${assignments.length} total course tasks`}
          icon={FileText}
          color={pendingAssignments.length > 0 ? 'orange' : 'blue'}
          onClick={() => navigate('/student/assignments')}
        />
        <StatsCard
          title="Active MCQ Tests"
          value={data?.activeTests?.length || 0}
          subtitle={`${data?.upcomingTests?.length || 0} upcoming`}
          icon={TestTube2}
          color="purple"
          onClick={() => navigate('/student/tests')}
        />
        <StatsCard
          title="Latest Test Score"
          value={
            latestAttempt
              ? latestAttempt.test?.isResultPublished
                ? `${latestAttempt.percentage ?? 0}%`
                : 'Pending'
              : '—'
          }
          subtitle={
            latestAttempt
              ? latestAttempt.test?.isResultPublished
                ? latestAttempt.test?.title
                : `${latestAttempt.test?.title || 'Test'} (Awaiting publish)`
              : 'No attempts yet'
          }
          icon={Award}
          color="indigo"
          onClick={() =>
            navigate(latestAttempt ? `/student/results/${latestAttempt._id}` : '/student/results')
          }
        />
      </section>

      {/* Row 3: Actionable Lists & Attendance */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {!isOnlineStudent ? (
          <Card
            title="Attendance Breakdown"
            subtitle="Classroom attendance record"
            action={
              <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/student/attendance')}>
                Calendar
              </Button>
            }
          >
            {pieData.length > 0 ? (
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="w-36 h-36 flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} innerRadius={42} outerRadius={64} paddingAngle={3} dataKey="value">
                        {pieData.map((_, i) => (
                          <Cell key={i} fill={ATTENDANCE_COLORS[i % ATTENDANCE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2.5 flex-1">
                  {pieData.map((d, i) => (
                    <div key={d.name} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-gray-600">
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: ATTENDANCE_COLORS[i] }}
                        />
                        {d.name}
                      </span>
                      <span className="font-semibold text-gray-900 tabular-nums">{d.value} days</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState icon={ClipboardList} title="No attendance records yet" description="Your classroom attendance will appear once marked." compact />
            )}
          </Card>
        ) : (
          <Card
            title="Pending Assignments"
            subtitle="Course tasks waiting for submission"
            action={
              <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/student/assignments')}>
                All Assignments
              </Button>
            }
          >
            {pendingAssignments.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {pendingAssignments.slice(0, 4).map((a) => (
                  <div key={a._id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{a.title}</p>
                      <p className="text-xs text-gray-500">
                        Due {new Date(a.deadline).toLocaleDateString('en-IN')} • Max {a.maxMarks} marks
                      </p>
                    </div>
                    <Button variant="secondary" size="xs" onClick={() => navigate('/student/assignments')}>
                      Submit
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={FileText} title="No pending assignments" description="You have submitted all assigned tasks." compact />
            )}
          </Card>
        )}

        <Card
          title="Upcoming & Active Tests"
          subtitle="MCQ examinations for your batch"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/student/tests')}>
              View All Tests
            </Button>
          }
        >
          {(data?.activeTests?.length || 0) + (data?.upcomingTests?.length || 0) > 0 ? (
            <div className="space-y-2.5">
              {(data?.activeTests || []).slice(0, 3).map((t) => {
                const alreadySubmitted =
                  t.myAttemptStatus && t.myAttemptStatus !== 'in-progress'
                return (
                  <div key={t._id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-primary-50/60 border border-primary-100">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900 truncate">{t.title}</p>
                        <StatusBadge
                          status={alreadySubmitted ? 'pending' : 'active'}
                          label={alreadySubmitted ? 'Submitted' : 'Live Now'}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{t.duration} min • {t.subject?.name || 'Assessment'}</p>
                    </div>
                    {alreadySubmitted && !t.allowMultipleAttempts ? (
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => navigate(`/student/results/${t.myAttemptId}`)}
                      >
                        Status
                      </Button>
                    ) : (
                      <Button variant="primary" size="xs" onClick={() => navigate(`/student/tests/${t._id}/instructions`)}>
                        {t.myAttemptStatus === 'in-progress' ? 'Resume' : 'Start'}
                      </Button>
                    )}
                  </div>
                )
              })}
              {(data?.upcomingTests || []).slice(0, 3).map((t) => (
                <div key={t._id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-gray-50">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {t.duration} min • {t.startTime ? new Date(t.startTime).toLocaleDateString('en-IN') : 'Scheduled'}
                    </p>
                  </div>
                  <StatusBadge status="scheduled" />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={TestTube2} title="No upcoming tests" description="New scheduled tests will show up here." compact />
          )}
        </Card>

        <Card
          title="Recent Study Materials"
          subtitle="Notes and resources uploaded for your batch"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/student/notes')}>
              All Notes
            </Button>
          }
        >
          {data?.recentMaterials?.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {data.recentMaterials.slice(0, 4).map((m) => (
                <div key={m._id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{m.title}</p>
                      <p className="text-xs text-gray-500 truncate">{m.subject?.name || 'Material'}</p>
                    </div>
                  </div>
                  {m.fileUrl && (
                    <a
                      href={m.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-primary-600 hover:text-primary-700 hover:underline flex-shrink-0"
                    >
                      Open
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={FileText} title="No study materials yet" description="Notes shared by your teachers will appear here." compact />
          )}
        </Card>

        <Card
          title="Announcements"
          subtitle="Latest updates from institute & teachers"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/student/announcements')}>
              All Notices
            </Button>
          }
        >
          {data?.announcements?.length > 0 ? (
            <div className="space-y-3">
              {data.announcements.slice(0, 4).map((a) => (
                <div key={a._id} className="p-3 rounded-xl bg-gray-50 flex items-start gap-2.5">
                  <Megaphone className="w-4 h-4 text-primary-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">{a.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{a.content}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Megaphone} title="No announcements" description="You're up to date with all institute notices." compact />
          )}
        </Card>
      </section>

      {/* Row 4: Accessible Horizontal Course Catalog Preview (no forced marquee motion) */}
      {slideshow.length > 0 && (
        <Card
          title="Explore Excellup Programs"
          subtitle="Offline coaching & online self-paced courses"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/student/learning')}>
              Course Catalog
            </Button>
          }
        >
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {slideshow.map((item) => (
              <div
                key={`${item.kind}-${item._id}`}
                role="button"
                tabIndex={0}
                onClick={() => navigate(item.link || '/student/learning')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    navigate(item.link || '/student/learning')
                  }
                }}
                className="w-64 flex-shrink-0 snap-start rounded-xl border border-gray-200/80 bg-gray-50/70 hover:bg-white hover:border-primary-300 hover:shadow-card p-4 cursor-pointer transition-all"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      item.kind === 'Online'
                        ? 'bg-primary-50 text-primary-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {item.kind}
                  </span>
                  <span className="text-[11px] font-medium text-gray-500">{item.duration}</span>
                </div>
                <p className="font-semibold text-gray-900 text-sm line-clamp-1">{item.title}</p>
                <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                  <span className="truncate">{item.subtitle}</span>
                  <span className="font-semibold text-primary-700 flex-shrink-0 ml-2 tabular-nums">
                    {item.meta}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
