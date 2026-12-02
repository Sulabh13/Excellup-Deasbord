import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { lmsService } from '../../../services'
import {
  PageHeader, StatsCard, Card, Button, StatusBadge,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../../components/ui'
import {
  BookOpen, Users, Video, Award, Plus,
  ArrowRight, PlayCircle, FileText, Layers
} from 'lucide-react'

export default function LmsDashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [recentCourses, setRecentCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const loadData = useCallback(async () => {
    try {
      const [statsRes, coursesRes] = await Promise.all([
        lmsService.getStats(),
        lmsService.getAllCourses({ limit: 4 }),
      ])
      setStats(statsRes.data?.data || {})
      setRecentCourses(coursesRes.data?.data?.courses || [])
      setError('')
    } catch {
      setError('Failed to load LMS overview. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadData()
    })
    return () => { active = false }
  }, [loadData, refreshTick])

  if (loading) return <LoadingSkeleton variant="page" />

  if (error && !stats) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader
          title="Online Learning (LMS)"
          description="Manage online video courses, chapters, lectures, and assignments"
        />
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

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Online Learning Management (LMS)"
        description="Manage online video courses, chapters, lectures, categories, and student assignments."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'LMS Overview' }]}
        actions={
          <Button
            variant="primary"
            size="md"
            leftIcon={Plus}
            onClick={() => navigate('/admin/lms/courses?create=true')}
          >
            Create Course
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Online Courses" value={stats?.totalCourses ?? 0} icon={BookOpen} color="purple" />
        <StatsCard title="Enrolled Learners" value={stats?.totalEnrolledStudents ?? 0} icon={Users} color="blue" />
        <StatsCard title="Video Lectures" value={stats?.totalLectures ?? 0} icon={Video} color="green" />
        <StatsCard title="Avg Completion" value={`${stats?.avgCompletion ?? 0}%`} icon={Award} color="orange" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card onClick={() => navigate('/admin/lms/courses')} className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Course Catalog &amp; Builder</h3>
            <p className="text-xs text-gray-500 mt-1">
              Publish courses, manage pricing, assign instructors, and organize modules.
            </p>
          </div>
        </Card>
        <Card onClick={() => navigate('/admin/lms/assignments')} className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Online Assignments</h3>
            <p className="text-xs text-gray-500 mt-1">
              Review student submissions, grade marks, and provide feedback.
            </p>
          </div>
        </Card>
        <Card onClick={() => navigate('/admin/lms/categories')} className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Course Categories</h3>
            <p className="text-xs text-gray-500 mt-1">
              Organize domains such as Web Dev, Python, DSA, and Data Science.
            </p>
          </div>
        </Card>
      </div>

      <Card
        title="Active Online Courses"
        subtitle="Recently created or updated courses"
        action={
          <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/admin/lms/courses')}>
            View All Courses
          </Button>
        }
      >
        {recentCourses.length === 0 ? (
          <EmptyState
            icon={Video}
            title="No online courses yet"
            description="Create your first video course to add modules and lectures."
            action="Create Course"
            onAction={() => navigate('/admin/lms/courses?create=true')}
            compact
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentCourses.map((course) => (
              <Link
                key={course._id}
                to={`/admin/lms/courses/${course._id}`}
                className="border border-gray-200/80 rounded-xl overflow-hidden hover:border-primary-300 hover:shadow-card-hover transition-all group flex flex-col bg-white"
              >
                <div className="h-36 bg-gray-100 relative overflow-hidden">
                  {course.thumbnail ? (
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary-50 text-primary-600">
                      <PlayCircle className="w-10 h-10" />
                    </div>
                  )}
                  <span className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/95 text-gray-800 shadow-sm">
                    {course.level}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-primary-600 uppercase tracking-wide truncate">
                        {course.category?.name || course.categoryName || 'General'}
                      </span>
                      <StatusBadge status={course.status || 'published'} />
                    </div>
                    <h4 className="font-semibold text-gray-900 text-sm mt-1.5 line-clamp-2 group-hover:text-primary-700 transition-colors">
                      {course.title}
                    </h4>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs text-gray-500">
                    <span>{course.duration}</span>
                    <span className="font-bold text-gray-900 tabular-nums">
                      {course.price > 0 ? `₹${course.price.toLocaleString('en-IN')}` : 'Free'}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
