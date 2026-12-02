import { useState, useEffect, useCallback } from 'react'
import { courseService } from '../../services'
import {
  PageHeader, StatsCard, Card, DataTable, Modal, ConfirmDialog,
  SearchInput, StatusBadge, Button, Input, Select, Textarea
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Pencil, Trash2, Users, Layers, IndianRupee, BookOpen } from 'lucide-react'
import toast from 'react-hot-toast'

const DURATION_OPTIONS = [
  '1 Month', '2 Months', '3 Months', '4 Months', '6 Months',
  '9 Months', '12 Months', '18 Months', '24 Months',
]

const buildCourseCodePreview = (name) => {
  const words = String(name || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return ''
  let prefix =
    words.length >= 2
      ? words.slice(0, 4).map((w) => w[0]).join('').toUpperCase()
      : words[0].slice(0, 4).toUpperCase()
  if (prefix.length < 2) prefix = `${prefix}CRS`.slice(0, 3)
  return `${prefix}-101`
}

export default function CoursesPage() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [modeFilter, setModeFilter] = useState('')
  const [modal, setModal] = useState({ type: null, data: null })
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [codeEditedManually, setCodeEditedManually] = useState(false)

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm()
  const watchedName = watch('name')

  const fetchCourses = useCallback(async () => {
    try {
      const r = await courseService.getAll()
      setCourses(r.data.data || [])
      setError('')
    } catch {
      setError('Failed to load courses. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchCourses()
    })
    return () => { active = false }
  }, [fetchCourses])

  useEffect(() => {
    if (modal.type === 'add' && !codeEditedManually && watchedName) {
      setValue('code', buildCourseCodePreview(watchedName))
    }
  }, [watchedName, modal.type, codeEditedManually, setValue])

  const openAdd = () => {
    reset({ duration: '6 Months', deliveryMode: 'offline', isActive: true, fees: 0 })
    setCodeEditedManually(false)
    setModal({ type: 'add', data: null })
  }

  const openEdit = (c) => {
    setCodeEditedManually(true)
    setModal({ type: 'edit', data: c })
    reset({
      name: c.name || '',
      code: c.code || '',
      duration: c.duration || '6 Months',
      fees: c.fees ?? 0,
      deliveryMode: c.deliveryMode || 'offline',
      description: c.description || '',
      isActive: c.isActive !== false,
    })
  }

  const closeModal = () => {
    setModal({ type: null, data: null })
    reset()
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const payload = { ...data, fees: Number(data.fees || 0) }
      if (modal.type === 'add') {
        await courseService.create(payload)
        toast.success('Course created!')
      } else {
        await courseService.update(modal.data._id, payload)
        toast.success('Course updated!')
      }
      closeModal()
      setLoading(true)
      fetchCourses()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving course')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await courseService.delete(confirmDelete)
      toast.success('Course deleted')
      setConfirmDelete(null)
      setLoading(true)
      fetchCourses()
    } catch {
      toast.error('Failed to delete course')
    } finally {
      setDeleting(false)
    }
  }

  const filtered = courses.filter((c) => {
    const matchSearch =
      !search ||
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.code?.toLowerCase().includes(search.toLowerCase())
    const matchMode = !modeFilter || (c.deliveryMode || 'offline') === modeFilter
    return matchSearch && matchMode
  })

  const totalBatches = courses.reduce((s, c) => s + (c.batchCount || 0), 0)
  const totalStudents = courses.reduce((s, c) => s + (c.totalStudents || 0), 0)
  const totalIncome = courses.reduce((s, c) => s + (c.totalIncome || 0), 0)

  const columns = [
    {
      key: 'name',
      label: 'Course & Mode',
      render: (c) => (
        <div>
          <p className="font-medium text-gray-900">{c.name}</p>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            {c.deliveryMode || 'offline'}
          </span>
        </div>
      ),
    },
    {
      key: 'code',
      label: 'Code',
      className: 'font-mono text-xs text-gray-600',
    },
    {
      key: 'duration',
      label: 'Duration',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell text-gray-600',
    },
    {
      key: 'fees',
      label: 'Fees',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell font-medium text-gray-800 tabular-nums',
      render: (c) => `₹${Number(c.fees || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'batchCount',
      label: 'Batches',
      align: 'center',
      className: 'font-semibold text-primary-700 tabular-nums',
      render: (c) => c.batchCount ?? 0,
    },
    {
      key: 'totalStudents',
      label: 'Students',
      align: 'center',
      className: 'font-semibold text-blue-700 tabular-nums',
      render: (c) => c.totalStudents ?? 0,
    },
    {
      key: 'totalIncome',
      label: 'Course Income',
      align: 'right',
      className: 'font-bold text-emerald-700 tabular-nums',
      render: (c) => `₹${Number(c.totalIncome || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (c) => <StatusBadge status={c.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => openEdit(c)}
            aria-label={`Edit ${c.name}`}
            title="Edit Course"
            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(c._id)}
            aria-label={`Delete ${c.name}`}
            title="Delete Course"
            className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Courses"
        description="Manage institute programs, durations, delivery modes, and track batches & revenue per course."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Courses' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={openAdd}>
            Add Course
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard title="Total Batches" value={totalBatches} icon={Layers} color="purple" />
        <StatsCard title="Students Enrolled" value={totalStudents} icon={Users} color="blue" />
        <StatsCard
          title="Total Course Income"
          value={`₹${totalIncome.toLocaleString('en-IN')}`}
          icon={IndianRupee}
          color="green"
        />
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search by course name or code..."
              ariaLabel="Search courses"
            />
          </div>
          <select
            aria-label="Filter by delivery mode"
            className="input-field sm:w-48"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
          >
            <option value="">All Modes</option>
            <option value="offline">Offline</option>
            <option value="online">Online</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          fetchCourses()
        }}
        emptyState={{
          icon: BookOpen,
          title: search || modeFilter ? 'No matching courses' : 'No courses created yet',
          description: search || modeFilter
            ? 'Clear or adjust your search filters.'
            : 'Create your first institute course to attach subjects and batches.',
          action: search || modeFilter ? 'Reset Filters' : 'Add Course',
          onAction: search || modeFilter
            ? () => {
                setSearch('')
                setModeFilter('')
              }
            : openAdd,
        }}
        mobileRender={(c) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900">{c.name}</p>
                <p className="text-xs font-mono text-gray-500">
                  {c.code} • {(c.deliveryMode || 'offline').toUpperCase()}
                </p>
              </div>
              <StatusBadge status={c.isActive ? 'active' : 'inactive'} />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs bg-gray-50 rounded-lg p-2.5 text-center">
              <div>
                <p className="text-gray-400">Fees</p>
                <p className="font-semibold tabular-nums">₹{Number(c.fees || 0).toLocaleString('en-IN')}</p>
              </div>
              <div>
                <p className="text-gray-400">Batches</p>
                <p className="font-semibold tabular-nums">{c.batchCount ?? 0}</p>
              </div>
              <div>
                <p className="text-gray-400">Students</p>
                <p className="font-semibold tabular-nums">{c.totalStudents ?? 0}</p>
              </div>
            </div>
            <div className="flex justify-end gap-1">
              <Button variant="ghost" size="xs" onClick={() => openEdit(c)}>Edit</Button>
              <Button variant="ghost" size="xs" className="text-rose-600" onClick={() => setConfirmDelete(c._id)}>Delete</Button>
            </div>
          </div>
        )}
      />

      <Modal
        isOpen={modal.type === 'add' || modal.type === 'edit'}
        onClose={closeModal}
        title={modal.type === 'add' ? 'Add Course' : 'Edit Course'}
        subtitle="Define curriculum program details and default fee"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Course Name"
              required
              placeholder="e.g. Full Stack MERN"
              error={errors.name?.message}
              {...register('name', { required: 'Course name is required' })}
            />
            <Input
              label="Course Code"
              placeholder="Auto from name, e.g. FSM-101"
              className="font-mono"
              {...register('code')}
              onChange={(e) => {
                setCodeEditedManually(true)
                setValue('code', e.target.value.toUpperCase())
              }}
            />
            <Select label="Duration" required {...register('duration', { required: 'Duration required' })}>
              {DURATION_OPTIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </Select>
            <Input label="Default Fee (₹)" type="number" min="0" placeholder="20000" {...register('fees')} />
            <div className="sm:col-span-2">
              <Select label="Delivery Mode" {...register('deliveryMode')}>
                <option value="offline">Offline Classroom</option>
                <option value="online">Online Learning</option>
                <option value="hybrid">Hybrid (Offline + Online)</option>
              </Select>
            </div>
          </div>
          <Textarea label="Description" placeholder="Course curriculum overview" {...register('description')} />
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" {...register('isActive')} className="w-4 h-4 rounded text-primary-600" />
            <span>Active course</span>
          </label>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={closeModal} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              Save Course
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Course"
        message="Delete this course? Related batches and fee structures may be affected."
        confirmLabel="Delete Course"
      />
    </div>
  )
}
