import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { dashboardService, financeService, lmsService } from '../../services'
import {
  PageHeader, StatsCard, Card, StatusBadge, Button,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import {
  Users, GraduationCap, Layers, BookOpen, ClipboardList, TestTube2,
  TrendingUp, Wallet, AlertCircle, Video, Plus, CreditCard, Megaphone, ArrowRight
} from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar
} from 'recharts'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [core, setCore] = useState(null)
  const [finance, setFinance] = useState(null)
  const [lms, setLms] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const loadDashboard = useCallback(async () => {
    const [coreRes, finRes, lmsRes] = await Promise.allSettled([
      dashboardService.getAdminDashboard(),
      financeService.getDashboardStats(),
      lmsService.getStats(),
    ])

    if (coreRes.status === 'fulfilled') {
      setCore(coreRes.value.data?.data || {})
      setError('')
    } else {
      setError('Failed to load institute overview. Please check your connection and retry.')
    }

    if (finRes.status === 'fulfilled') {
      setFinance(finRes.value.data?.data || null)
    }
    if (lmsRes.status === 'fulfilled') {
      setLms(lmsRes.value.data?.data || null)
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

  if (error && !core) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="Admin Overview" description="Institute operations, academics, LMS, and finance summary" />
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

  const enrollmentChart =
    core?.enrollmentChart?.map((e) => ({
      name: MONTHS[(e._id?.month || 1) - 1],
      enrollments: e.count,
    })) || []

  const batchChart =
    core?.batchDistribution?.map((b) => ({
      name: b.name,
      students: b.count,
    })) || []

  const finCards = finance?.cards || {}

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Institute Overview"
        description="Real-time snapshot across academics, attendance, online learning, and finance."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={TestTube2} onClick={() => navigate('/admin/results')}>
              Test Results
            </Button>
            <Button variant="secondary" size="sm" leftIcon={Megaphone} onClick={() => navigate('/admin/announcements')}>
              Post Notice
            </Button>
            <Button variant="secondary" size="sm" leftIcon={CreditCard} onClick={() => navigate('/admin/finance/collect')}>
              Collect Fee
            </Button>
            <Button variant="primary" size="sm" leftIcon={Plus} onClick={() => navigate('/admin/students')}>
              Add Student
            </Button>
          </>
        }
      />

      {/* Row 1: Core Operations KPIs */}
      <section aria-label="Core operations metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Active Students"
          value={core?.totalStudents ?? 0}
          subtitle={`${core?.totalCourses ?? 0} courses running`}
          icon={GraduationCap}
          color="purple"
          onClick={() => navigate('/admin/students')}
        />
        <StatsCard
          title="Faculty & Teachers"
          value={core?.totalTeachers ?? 0}
          subtitle={`${core?.totalBatches ?? 0} active batches`}
          icon={Users}
          color="blue"
          onClick={() => navigate('/admin/teachers')}
        />
        <StatsCard
          title="Today's Attendance"
          value={core?.todayAttendance ?? 0}
          subtitle="Students marked present"
          icon={ClipboardList}
          color="green"
          onClick={() => navigate('/admin/attendance')}
        />
        <StatsCard
          title="Assessments"
          value={core?.activeTests ?? 0}
          subtitle={`${core?.upcomingTests ?? 0} upcoming scheduled`}
          icon={TestTube2}
          color="orange"
          onClick={() => navigate('/admin/tests')}
        />
      </section>

      {/* Row 2: Financial & LMS Summary */}
      <section aria-label="Financial and LMS metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Revenue"
          value={`₹${Number(finCards.totalRevenue || 0).toLocaleString('en-IN')}`}
          subtitle="Collected across all verticals"
          icon={TrendingUp}
          color="green"
          onClick={() => navigate('/admin/finance')}
        />
        <StatsCard
          title="Pending Dues"
          value={`₹${Number(finCards.totalPendingAmount || 0).toLocaleString('en-IN')}`}
          subtitle="Student dues & receivables"
          icon={AlertCircle}
          color="red"
          onClick={() => navigate('/admin/finance/pending')}
        />
        <StatsCard
          title="Net In-Fund Balance"
          value={`₹${Number(finCards.inFundAmount || 0).toLocaleString('en-IN')}`}
          subtitle={`Expenses: ₹${Number(finCards.totalExpenses || 0).toLocaleString('en-IN')}`}
          icon={Wallet}
          color="indigo"
          onClick={() => navigate('/admin/finance/ledger')}
        />
        <StatsCard
          title="Online LMS Courses"
          value={lms?.totalCourses ?? 0}
          subtitle={`${lms?.totalEnrolledStudents ?? 0} learners • ${lms?.avgCompletion ?? 0}% avg completion`}
          icon={Video}
          color="purple"
          onClick={() => navigate('/admin/lms')}
        />
      </section>

      {/* Row 3: Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Monthly Enrollments"
          subtitle="New batch enrollments over the last 6 months"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/admin/students')}>
              Directory
            </Button>
          }
        >
          {enrollmentChart.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={enrollmentChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="enrollments"
                    name="Enrollments"
                    stroke="#7C3AED"
                    strokeWidth={2.5}
                    dot={{ fill: '#7C3AED', r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="No enrollment history yet"
              description="Enroll students into batches to track monthly growth."
              compact
            />
          )}
        </Card>

        <Card
          title="Batch-wise Student Strength"
          subtitle="Active enrollments across top batches"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/admin/batches')}>
              Manage Batches
            </Button>
          }
        >
          {batchChart.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={batchChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="students" name="Students" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={Layers}
              title="No active batches yet"
              description="Create a batch and enroll students to view capacity distribution."
              compact
            />
          )}
        </Card>
      </section>

      {/* Row 4: Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Recently Joined Students"
          subtitle="Latest student accounts created"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/admin/students')}>
              View All
            </Button>
          }
        >
          {core?.recentStudents?.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {core.recentStudents.map((s) => (
                <div key={s._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-9 h-9 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-semibold text-sm flex-shrink-0">
                    {s.name?.[0]?.toUpperCase() || 'S'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate">{s.name}</p>
                    <p className="text-xs text-gray-500 truncate">{s.email}</p>
                  </div>
                  <span className="text-xs text-gray-400 tabular-nums flex-shrink-0">
                    {new Date(s.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={GraduationCap} title="No students yet" description="Add your first student to get started." compact />
          )}
        </Card>

        <Card
          title="Recent MCQ Tests"
          subtitle="Latest assessments created across batches"
          action={
            <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/admin/tests')}>
              Manage Tests
            </Button>
          }
        >
          {core?.recentTests?.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {core.recentTests.map((t) => (
                <div key={t._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-9 h-9 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center flex-shrink-0">
                    <TestTube2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {t.subject?.name || 'General'} {t.batch?.name ? `• ${t.batch.name}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={TestTube2} title="No tests created" description="Schedule an MCQ test for a batch." compact />
          )}
        </Card>
      </section>
    </div>
  )
}
