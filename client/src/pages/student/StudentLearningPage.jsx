import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { lmsService } from '../../services'
import {
  PageHeader, Card, Tabs, SearchInput, Button,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { BookOpen, PlayCircle, Video, PlusCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function StudentLearningPage() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState([])
  const [catalog, setCatalog] = useState([])
  const [activeTab, setActiveTab] = useState('enrolled')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [enrollingId, setEnrollingId] = useState(null)

  const loadLearning = useCallback(async () => {
    try {
      const [myRes, allRes] = await Promise.all([
        lmsService.getMyLearning(),
        lmsService.getAllCourses({ limit: 50 }),
      ])
      const enrolledList = myRes.data?.data || []
      setCourses(enrolledList)
      const enrolledIds = new Set(enrolledList.map((c) => c._id))
      const allList = allRes.data?.data?.courses || []
      setCatalog(allList.filter((c) => !enrolledIds.has(c._id)))
      setError('')
    } catch {
      setError('Failed to load your courses. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadLearning()
    })
    return () => { active = false }
  }, [loadLearning])

  const handleSelfEnroll = async (courseId) => {
    setEnrollingId(courseId)
    try {
      await lmsService.enrollStudent(courseId)
      toast.success('Enrolled successfully! Opening your course.')
      await loadLearning()
      setActiveTab('enrolled')
      navigate(`/student/learning/${courseId}`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Enrollment failed')
    } finally {
      setEnrollingId(null)
    }
  }

  const filterList = (list) =>
    list.filter(
      (c) =>
        !search.trim() ||
        c.title?.toLowerCase().includes(search.toLowerCase()) ||
        (c.category?.name || c.categoryName || '').toLowerCase().includes(search.toLowerCase())
    )

  const visibleEnrolled = filterList(courses)
  const visibleCatalog = filterList(catalog)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="My Learning"
        description="Resume enrolled video courses, track module completion, or enroll in free catalog courses."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'My Learning' }]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'enrolled', label: 'Enrolled Courses', count: courses.length },
            { id: 'discover', label: 'Course Catalog', count: catalog.length },
          ]}
        />
        <div className="sm:w-72">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search courses..."
            ariaLabel="Search courses"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadLearning()
          }}
        />
      ) : activeTab === 'enrolled' ? (
        visibleEnrolled.length === 0 ? (
          <Card>
            <EmptyState
              icon={BookOpen}
              title={search ? 'No matching enrolled courses' : 'No online courses enrolled'}
              description={
                search
                  ? 'Try another keyword.'
                  : 'Explore the Course Catalog tab for free courses or ask your coordinator to assign a track.'
              }
              action={!search && catalog.length > 0 ? 'Browse Course Catalog' : undefined}
              onAction={!search && catalog.length > 0 ? () => setActiveTab('discover') : undefined}
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleEnrolled.map((course) => (
              <div
                key={course._id}
                className="bg-white rounded-xl border border-gray-200/80 shadow-card overflow-hidden flex flex-col hover:shadow-card-hover transition-all group"
              >
                <div className="h-44 bg-slate-900 relative overflow-hidden">
                  {course.thumbnail ? (
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary-950 text-primary-300">
                      <Video className="w-12 h-12" />
                    </div>
                  )}
                  <span className="absolute top-3 right-3 bg-black/70 text-white font-semibold text-[11px] px-2.5 py-0.5 rounded-full backdrop-blur-sm">
                    {course.level}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <span className="text-[11px] font-bold text-primary-600 uppercase tracking-wider">
                      {course.category?.name || course.categoryName || 'Course'}
                    </span>
                    <h3 className="font-bold text-gray-900 text-base mt-1 line-clamp-2">{course.title}</h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Instructor: {course.teacher?.name || 'Excellup Faculty'}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-gray-600">Progress</span>
                      <span className="font-bold text-primary-700 tabular-nums">{course.progressPercent || 0}%</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary-600 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, course.progressPercent || 0)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-gray-500 tabular-nums">
                      {course.completedLectures || 0} of {course.totalLectures || 0} lectures completed
                    </p>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={PlayCircle}
                    className="w-full"
                    onClick={() => navigate(`/student/learning/${course._id}`)}
                  >
                    {course.progressPercent > 0 ? 'Continue Learning' : 'Start Learning'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : visibleCatalog.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No additional courses available"
            description="You are enrolled in all currently published catalog courses."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleCatalog.map((course) => {
            const isFree = course.courseType === 'Free' || !course.price
            return (
              <div
                key={course._id}
                className="bg-white rounded-xl border border-gray-200/80 shadow-card overflow-hidden flex flex-col"
              >
                <div className="h-40 bg-slate-900 relative overflow-hidden">
                  {course.thumbnail ? (
                    <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-indigo-950 text-indigo-300">
                      <Video className="w-10 h-10" />
                    </div>
                  )}
                  <span
                    className={`absolute top-3 left-3 text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                      isFree ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                    }`}
                  >
                    {isFree ? 'FREE' : `₹${course.price?.toLocaleString('en-IN')}`}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <span className="text-[11px] font-bold text-primary-600 uppercase tracking-wider">
                      {course.category?.name || course.categoryName || 'Course'}
                    </span>
                    <h3 className="font-bold text-gray-900 text-base mt-1 line-clamp-2">{course.title}</h3>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{course.description}</p>
                  </div>
                  {isFree ? (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={PlusCircle}
                      loading={enrollingId === course._id}
                      className="w-full"
                      onClick={() => handleSelfEnroll(course._id)}
                    >
                      Enroll for Free
                    </Button>
                  ) : (
                    <p className="text-xs text-center text-amber-800 bg-amber-50 border border-amber-200/80 py-2.5 px-3 rounded-lg font-medium">
                      Contact institute admin to enroll in this paid course
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
