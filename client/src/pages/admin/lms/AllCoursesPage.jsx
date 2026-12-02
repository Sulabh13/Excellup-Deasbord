import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { lmsService, teacherService } from '../../../services'
import {
  PageHeader, Card, Modal, ConfirmDialog, SearchInput, StatusBadge,
  Button, Input, Select, Textarea, LoadingSkeleton, ErrorState, EmptyState
} from '../../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Pencil, Trash2, PlayCircle, BookOpen, Video, Layers } from 'lucide-react'
import toast from 'react-hot-toast'

export default function AllCoursesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [courses, setCourses] = useState([])
  const [categories, setCategories] = useState([])
  const [teachers, setTeachers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [modal, setModal] = useState({ open: false, mode: 'create', data: null })
  const [confirmDelete, setConfirmDelete] = useState(null)

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  const loadData = useCallback(async () => {
    try {
      const [cRes, catRes, tRes] = await Promise.all([
        lmsService.getAllCourses({ search, category: categoryFilter, level: levelFilter }),
        lmsService.getCategories(),
        teacherService.getAll(),
      ])
      setCourses(cRes.data?.data?.courses || [])
      setCategories(catRes.data?.data || [])
      setTeachers(tRes.data?.data?.teachers || tRes.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load online courses. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [search, categoryFilter, levelFilter])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadData()
    })
    return () => { active = false }
  }, [loadData])

  const openCreate = useCallback(() => {
    reset({
      title: '',
      description: '',
      thumbnail: '',
      category: '',
      teacher: '',
      status: 'published',
      level: 'Beginner',
      duration: '20 hours',
      price: 0,
    })
    setModal({ open: true, mode: 'create', data: null })
  }, [reset])

  // Support deep link `/admin/lms/courses?create=true` from LMS Overview
  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      Promise.resolve().then(() => {
        openCreate()
        setSearchParams({}, { replace: true })
      })
    }
  }, [searchParams, setSearchParams, openCreate])

  const openEdit = (course) => {
    reset({
      title: course.title || '',
      description: course.description || '',
      thumbnail: course.thumbnail || '',
      category: course.category?._id || course.category || '',
      level: course.level || 'Beginner',
      teacher: course.teacher?._id || course.teacher || '',
      duration: course.duration || '20 hours',
      price: course.price ?? 0,
      status: course.status || 'published',
    })
    setModal({ open: true, mode: 'edit', data: course })
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const payload = { ...data, price: Number(data.price || 0) }
      if (modal.mode === 'create') {
        await lmsService.createCourse(payload)
        toast.success('Course created successfully!')
      } else {
        await lmsService.updateCourse(modal.data._id, payload)
        toast.success('Course updated successfully!')
      }
      setModal({ open: false, mode: 'create', data: null })
      setLoading(true)
      loadData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save course')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await lmsService.deleteCourse(confirmDelete)
      toast.success('Course deleted')
      setConfirmDelete(null)
      setLoading(true)
      loadData()
    } catch {
      toast.error('Failed to delete course')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Online Courses"
        description={`${courses.length} online video course${courses.length === 1 ? '' : 's'} in the LMS catalog`}
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'LMS', to: '/admin/lms' },
          { label: 'Online Courses' },
        ]}
        actions={
          <>
            <Button variant="secondary" size="md" leftIcon={Layers} onClick={() => navigate('/admin/lms/categories')}>
              Categories
            </Button>
            <Button variant="primary" size="md" leftIcon={Plus} onClick={openCreate}>
              Add Course
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={(v) => {
                setLoading(true)
                setSearch(v)
              }}
              placeholder="Search courses by title..."
              ariaLabel="Search online courses"
            />
          </div>
          <select
            aria-label="Filter by category"
            className="input-field sm:w-52"
            value={categoryFilter}
            onChange={(e) => {
              setLoading(true)
              setCategoryFilter(e.target.value)
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by level"
            className="input-field sm:w-44"
            value={levelFilter}
            onChange={(e) => {
              setLoading(true)
              setLevelFilter(e.target.value)
            }}
          >
            <option value="">All Levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadData()
          }}
        />
      ) : courses.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No online courses found"
            description="Create an online course, then add modules, video lectures, and enrollments."
            action="Add Course"
            onAction={openCreate}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => (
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
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <StatusBadge status={course.status || 'published'} />
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-black/65 text-white backdrop-blur-sm">
                    {course.level}
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 bg-white/95 text-gray-900 font-bold text-xs px-2.5 py-1 rounded-lg shadow tabular-nums">
                  {course.price > 0 ? `₹${course.price.toLocaleString('en-IN')}` : 'FREE'}
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <span className="text-[11px] font-bold text-primary-600 uppercase tracking-wider">
                    {course.category?.name || course.categoryName || 'General'}
                  </span>
                  <h3 className="text-base font-bold text-gray-900 mt-1 line-clamp-2">{course.title}</h3>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                    {course.description || 'No description provided.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                      {course.teacher?.name?.[0]?.toUpperCase() || 'T'}
                    </div>
                    <span className="font-medium text-gray-700 truncate">
                      {course.teacher?.name || 'Unassigned'}
                    </span>
                  </div>
                  <span className="flex-shrink-0">{course.duration}</span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    to={`/admin/lms/courses/${course._id}`}
                    className="flex-1 btn-primary py-2 text-xs"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Manage Lectures
                  </Link>
                  <button
                    type="button"
                    onClick={() => openEdit(course)}
                    aria-label={`Edit ${course.title}`}
                    title="Edit Course"
                    className="p-2 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors border border-gray-200"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(course._id)}
                    aria-label={`Delete ${course.title}`}
                    title="Delete Course"
                    className="p-2 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-gray-200"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modal.open}
        onClose={() => setModal({ open: false, mode: 'create', data: null })}
        title={modal.mode === 'create' ? 'Create Online Course' : 'Edit Course Details'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Course Title"
            required
            placeholder="e.g. Complete Full Stack MERN Bootcamp 2026"
            error={errors.title?.message}
            {...register('title', { required: 'Course title is required' })}
          />
          <Textarea
            label="Course Description"
            placeholder="What students will learn in this course..."
            {...register('description')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Category" {...register('category')}>
              <option value="">Select Category</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </Select>
            <Select label="Course Level" {...register('level')}>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
              <option value="All Levels">All Levels</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select label="Assigned Teacher" {...register('teacher')}>
              <option value="">Select Teacher</option>
              {teachers.map((t) => (
                <option key={t.user?._id || t._id} value={t.user?._id || t._id}>
                  {t.user?.name || t.name}
                </option>
              ))}
            </Select>
            <Input label="Duration" placeholder="e.g. 30 hours" {...register('duration')} />
            <Input label="Price (₹, 0 for Free)" type="number" min="0" placeholder="0" {...register('price')} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Thumbnail Image URL" placeholder="https://..." {...register('thumbnail')} />
            <Select label="Course Status" {...register('status')}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </Select>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-100">
            <Button
              variant="secondary"
              onClick={() => setModal({ open: false, mode: 'create', data: null })}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              {modal.mode === 'create' ? 'Create Course' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Online Course"
        message="Are you sure you want to delete this course? All associated modules, lectures, and student progress will be removed."
        confirmLabel="Delete Course"
      />
    </div>
  )
}
