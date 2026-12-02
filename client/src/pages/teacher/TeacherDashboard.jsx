import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { dashboardService, doubtService, lmsService } from '../../services'
import { useAuth } from '../../context/AuthContext'
import {
  PageHeader, StatsCard, Card, StatusBadge, Button,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import {
  Layers, Users, TestTube2, ClipboardList, Upload, PlusCircle,
  MessageSquareMore, FileText, ArrowRight, Clock, Calendar
} from 'lucide-react'

export default function TeacherDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [openDoubts, setOpenDoubts] = useState([])
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const loadDashboard = useCallback(async () => {
    const [dashRes, doubtRes, assignRes] = await Promise.allSettled([
      dashboardService.getTeacherDashboard(),
      doubtService.getAll({ status: 'open' }),
      lmsService.getAllAssignments(),
    ])

    if (dashRes.status === 'fulfilled') {
      setData(dashRes.value.data?.data || {})
      setError('')
    } else {
      setError('Unable to load your teaching workspace. Please retry.')
    }

    if (doubtRes.status === 'fulfilled') {
      setOpenDoubts(doubtRes.value.data?.data || [])
    }
    if (assignRes.status === 'fulfilled') {
      setAssignments(assignRes.value.data?.data || [])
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
        <PageHeader title={`Welcome, ${user?.name || 'Teacher'}`} description="Your daily teaching workspace" />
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

  const assignedBatches = data?.assignedBatches || []
  const attendanceTodayMap = new Map(
    (data?.attendanceToday || []).map((row) => [String(row._id), row.count])
  )
  const markedTodayCount = assignedBatches.filter((b) => (attendanceTodayMap.get(String(b._id)) || 0) > 0).length

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={`Welcome back, ${user?.name || 'Teacher'}`}
        description="Manage today's attendance, open student doubts, assignments, and tests."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={Upload} onClick={() => navigate('/teacher/materials')}>
              Upload Material
            </Button>
            <Button variant="secondary" size="sm" leftIcon={PlusCircle} onClick={() => navigate('/teacher/tests/create')}>
              Create Test
            </Button>
            <Button variant="primary" size="sm" leftIcon={ClipboardList} onClick={() => navigate('/teacher/attendance')}>
              Mark Attendance
            </Button>
          </>
        }
      />

      {/* Row 1: Priority Teaching KPIs */}
      <section aria-label="Teaching summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Assigned Batches"
          value={assignedBatches.length}
          subtitle={`${markedTodayCount}/${assignedBatches.length} attendance marked today`}
          icon={Layers}
          color="blue"
          onClick={() => navigate('/teacher/batches')}
        />
        <StatsCard
          title="Total Students"
          value={data?.totalStudents ?? 0}
          subtitle="Across your active batches"
          icon={Users}
          color="green"
          onClick={() => navigate('/teacher/students')}
        />
        <StatsCard
          title="Open Student Doubts"
          value={openDoubts.length}
          subtitle={openDoubts.length > 0 ? 'Needs your reply' : 'All caught up'}
          icon={MessageSquareMore}
          color={openDoubts.length > 0 ? 'orange' : 'purple'}
          onClick={() => navigate('/teacher/doubts')}
        />
        <StatsCard
          title="Upcoming Tests"
          value={data?.upcomingTests?.length ?? 0}
          subtitle={`${assignments.length} active assignments`}
          icon={TestTube2}
          color="purple"
          onClick={() => navigate('/teacher/tests')}
        />
      </section>

      {/* Row 2: Today's Classes & Attendance Status */}
      <Card
        title="My Batches & Today's Attendance"
        subtitle="Quickly check schedule and mark daily attendance for each assigned batch"
        action={
          <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/teacher/batches')}>
            All Batches
          </Button>
        }
      >
        {assignedBatches.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {assignedBatches.map((b) => {
              const markedCount = attendanceTodayMap.get(String(b._id)) || 0
              const isMarked = markedCount > 0

              return (
                <div
                  key={b._id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-gray-200/80 bg-gray-50/60 hover:bg-white transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-700 font-bold text-sm flex items-center justify-center flex-shrink-0">
                      {b.name?.[0]?.toUpperCase() || 'B'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-gray-900 text-sm truncate">{b.name}</p>
                        <StatusBadge
                          status={isMarked ? 'completed' : 'pending'}
                          label={isMarked ? `Marked (${markedCount})` : 'Attendance Pending'}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        {b.course?.name || 'Course'} {b.subject?.name ? `• ${b.subject.name}` : ''}
                      </p>
                      {b.schedule && (
                        <p className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" aria-hidden="true" /> {b.schedule}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant={isMarked ? 'secondary' : 'primary'}
                    size="xs"
                    onClick={() => navigate('/teacher/attendance')}
                    className="self-start sm:self-center flex-shrink-0"
                  >
                    {isMarked ? 'Review' : 'Mark Now'}
                  </Button>
                </div>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon={Layers}
            title="No batches assigned yet"
            description="Once the institute administrator assigns batches to you, they will appear here."
            compact
          />
        )}
      </Card>

      {/* Row 3: Pending Doubts + Upcoming Tests + Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Open Student Doubts"
          subtitle="Questions awaiting your response"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/teacher/doubts')}>
              Open Inbox
            </Button>
          }
        >
          {openDoubts.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {openDoubts.slice(0, 5).map((d) => (
                <div key={d._id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{d.subject}</p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{d.message}</p>
                    <p className="text-[11px] text-gray-400 mt-1">
                      From {d.student?.name || 'Student'} {d.student?.studentId ? `(${d.student.studentId})` : ''}
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={MessageSquareMore}
              title="No open doubts"
              description="All student queries have been answered."
              compact
            />
          )}
        </Card>

        <Card
          title="Upcoming Tests & Assignments"
          subtitle="Scheduled assessments and active course tasks"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/teacher/lms/assignments')}>
              Grade Tasks
            </Button>
          }
        >
          <div className="space-y-3">
            {(data?.upcomingTests || []).slice(0, 3).map((t) => (
              <div key={t._id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                <div className="w-9 h-9 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center flex-shrink-0">
                  <TestTube2 className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                  <p className="text-xs text-gray-500 truncate">{t.subject?.name || 'MCQ Assessment'}</p>
                </div>
                <span className="text-xs text-gray-500 tabular-nums flex items-center gap-1 flex-shrink-0">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {new Date(t.startTime).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}

            {assignments.slice(0, 3).map((a) => (
              <div key={a._id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{a.title}</p>
                  <p className="text-xs text-gray-500 truncate">
                    {a.course?.title || 'LMS Assignment'} • Max {a.maxMarks} marks
                  </p>
                </div>
                <span className="text-xs text-gray-500 tabular-nums flex-shrink-0">
                  Due {new Date(a.deadline).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}

            {(data?.upcomingTests?.length || 0) === 0 && assignments.length === 0 && (
              <EmptyState
                icon={TestTube2}
                title="No upcoming tests or assignments"
                description="Create a test or course assignment whenever ready."
                compact
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
