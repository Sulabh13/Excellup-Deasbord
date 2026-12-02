import { useState, useEffect, useCallback } from 'react'
import { batchService, courseService, subjectService, teacherService, studentService } from '../../services'
import {
  PageHeader, Card, DataTable, Drawer, Modal, ConfirmDialog,
  SearchInput, StatusBadge, Button, Input, Select, Textarea, Tabs, EmptyState
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Pencil, Trash2, Eye, Clock, Calendar, Users, Layers, UserPlus, UserMinus } from 'lucide-react'
import toast from 'react-hot-toast'

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

const formatTo12Hr = (time24) => {
  if (!time24 || !time24.includes(':')) return time24 || ''
  if (time24.includes('AM') || time24.includes('PM')) return time24
  const [hStr, mStr] = time24.split(':')
  let h = parseInt(hStr, 10)
  const suffix = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${h}:${mStr} ${suffix}`
}

const to24Hr = (val, fallback = '08:00') => {
  if (!val) return fallback
  const match = String(val).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
  if (!match) return fallback
  let h = parseInt(match[1], 10)
  const m = match[2]
  const period = match[3]?.toUpperCase()
  if (period === 'PM' && h < 12) h += 12
  if (period === 'AM' && h === 12) h = 0
  return `${String(h).padStart(2, '0')}:${m}`
}

const buildBatchCodePreview = (course, startDate) => {
  if (!course) return ''
  const prefix = String(course.code || course.name || 'BATCH')
    .split('-')[0]
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8)
  const d = startDate ? new Date(startDate) : new Date()
  const valid = Number.isNaN(d.getTime()) ? new Date() : d
  return `${prefix}-${MONTHS_SHORT[valid.getMonth()]}-${valid.getFullYear()}`
}

export default function BatchesPage() {
  const [batches, setBatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [viewMode, setViewMode] = useState('list') // list | timetable
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ type: null, data: null })
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [courses, setCourses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [teachers, setTeachers] = useState([])
  const [allStudents, setAllStudents] = useState([])
  const [roster, setRoster] = useState([])
  const [rosterLoading, setRosterLoading] = useState(false)
  const [enrollStudentId, setEnrollStudentId] = useState('')
  const [enrolling, setEnrolling] = useState(false)

  const [scheduleDays, setScheduleDays] = useState(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
  const [codeEditedManually, setCodeEditedManually] = useState(false)

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm()
  const watchedCourseId = watch('courseId')
  const watchedStartDate = watch('startDate')
  const watchedStartSlot = watch('startTimeSlot')
  const watchedEndSlot = watch('endTimeSlot')

  const fetchBatches = useCallback(async () => {
    try {
      const r = await batchService.getAll()
      setBatches(r.data.data || [])
      setError('')
    } catch {
      setError('Failed to load batches. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchBatches()
    })
    return () => { active = false }
  }, [fetchBatches])

  useEffect(() => {
    courseService.getAll().then((r) => setCourses(r.data?.data || [])).catch(() => {})
    subjectService.getAll().then((r) => setSubjects(r.data?.data || [])).catch(() => {})
    teacherService
      .getAll()
      .then((r) => {
        const payload = r.data?.data
        setTeachers(Array.isArray(payload) ? payload : payload?.teachers || [])
      })
      .catch(() => {})
    studentService
      .getAll({ limit: 200 })
      .then((r) => {
        const payload = r.data?.data
        setAllStudents(Array.isArray(payload) ? payload : payload?.students || [])
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (modal.type === 'add' && !codeEditedManually && watchedCourseId) {
      const courseObj = courses.find((c) => c._id === watchedCourseId)
      const preview = buildBatchCodePreview(courseObj, watchedStartDate)
      if (preview) setValue('batchCode', preview)
    }
  }, [watchedCourseId, watchedStartDate, modal.type, codeEditedManually, courses, setValue])

  const loadRoster = async (batchId) => {
    setRosterLoading(true)
    try {
      const r = await batchService.getStudents(batchId)
      setRoster(r.data?.data || [])
    } catch {
      setRoster([])
    } finally {
      setRosterLoading(false)
    }
  }

  const openView = (b) => {
    setEnrollStudentId('')
    setModal({ type: 'view', data: b })
    loadRoster(b._id)
  }

  const openAdd = () => {
    const todayStr = new Date().toISOString().slice(0, 10)
    reset({
      startDate: todayStr,
      startTimeSlot: '08:00',
      endTimeSlot: '10:00',
      maxStudents: 30,
    })
    setScheduleDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
    setCodeEditedManually(false)
    setModal({ type: 'add', data: null })
  }

  const openEdit = (b) => {
    setCodeEditedManually(true)
    setModal({ type: 'edit', data: b })
    reset({
      name: b.name || '',
      batchCode: b.batchCode || '',
      courseId: b.course?._id || '',
      subjectId: b.subject?._id || '',
      teacherId: b.teacher?._id || '',
      startTimeSlot: to24Hr(b.startTimeSlot, '08:00'),
      endTimeSlot: to24Hr(b.endTimeSlot, '10:00'),
      startDate: b.startDate ? b.startDate.slice(0, 10) : '',
      endDate: b.endDate ? b.endDate.slice(0, 10) : '',
      maxStudents: b.maxStudents || 30,
      description: b.description || '',
    })
    setScheduleDays(
      Array.isArray(b.scheduleDays) && b.scheduleDays.length > 0
        ? b.scheduleDays
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    )
  }

  const closeModal = () => {
    setModal({ type: null, data: null })
    reset()
  }

  const toggleDay = (day) => {
    setScheduleDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    )
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const formattedTime =
        data.startTimeSlot && data.endTimeSlot
          ? `${formatTo12Hr(data.startTimeSlot)} - ${formatTo12Hr(data.endTimeSlot)}`
          : ''
      const schedule =
        scheduleDays.length > 0
          ? `${scheduleDays.join(', ')}${formattedTime ? ` • ${formattedTime}` : ''}`
          : data.schedule || ''

      const payload = {
        ...data,
        maxStudents: Number(data.maxStudents || 30),
        scheduleDays,
        startTimeSlot: data.startTimeSlot ? formatTo12Hr(data.startTimeSlot) : '',
        endTimeSlot: data.endTimeSlot ? formatTo12Hr(data.endTimeSlot) : '',
        schedule,
      }

      if (modal.type === 'add') {
        const res = await batchService.create(payload)
        const created = res.data?.data
        toast.success('Batch created! You can now enroll students.')
        closeModal()
        setLoading(true)
        await fetchBatches()
        if (created?._id) openView(created)
      } else {
        await batchService.update(modal.data._id, payload)
        toast.success('Batch updated!')
        closeModal()
        setLoading(true)
        fetchBatches()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving batch')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEnrollStudent = async () => {
    if (!enrollStudentId || !modal.data?._id) return
    setEnrolling(true)
    try {
      await batchService.enrollStudent(modal.data._id, enrollStudentId)
      toast.success('Student enrolled in batch!')
      setEnrollStudentId('')
      loadRoster(modal.data._id)
      fetchBatches()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to enroll student')
    } finally {
      setEnrolling(false)
    }
  }

  const handleRemoveStudent = async (studentId) => {
    if (!modal.data?._id) return
    try {
      await batchService.removeStudent(modal.data._id, studentId)
      toast.success('Student removed from batch')
      loadRoster(modal.data._id)
      fetchBatches()
    } catch {
      toast.error('Failed to remove student')
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await batchService.delete(confirmDelete)
      toast.success('Batch deleted')
      setConfirmDelete(null)
      setLoading(true)
      fetchBatches()
    } catch {
      toast.error('Failed to delete batch')
    } finally {
      setDeleting(false)
    }
  }

  const filteredSubjects = watchedCourseId
    ? subjects.filter((s) => (s.course?._id || s.course) === watchedCourseId)
    : subjects

  const filteredBatches = batches.filter(
    (b) =>
      !search ||
      b.name?.toLowerCase().includes(search.toLowerCase()) ||
      b.batchCode?.toLowerCase().includes(search.toLowerCase()) ||
      b.course?.name?.toLowerCase().includes(search.toLowerCase())
  )

  const columns = [
    {
      key: 'name',
      label: 'Batch',
      render: (b) => (
        <div>
          <p className="font-medium text-gray-900">{b.name}</p>
          <p className="font-mono text-xs text-primary-700 font-semibold sm:hidden">{b.batchCode}</p>
        </div>
      ),
    },
    {
      key: 'batchCode',
      label: 'Batch Code',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell font-mono text-xs text-primary-700 font-semibold',
    },
    {
      key: 'course',
      label: 'Course',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-600',
      render: (b) => b.course?.name || '—',
    },
    {
      key: 'teacher',
      label: 'Teacher',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-600',
      render: (b) => b.teacher?.name || 'Unassigned',
    },
    {
      key: 'schedule',
      label: 'Schedule',
      headerClassName: 'hidden lg:table-cell',
      className: 'hidden lg:table-cell text-xs text-gray-500',
      render: (b) => b.schedule || '—',
    },
    {
      key: 'capacity',
      label: 'Strength',
      align: 'center',
      className: 'font-semibold text-gray-800 tabular-nums',
      render: (b) => `${b.enrolledCount ?? 0} / ${b.maxStudents || 50}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (b) => <StatusBadge status={b.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (b) => (
        <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openView(b)}
            aria-label={`Inspect ${b.name}`}
            title="Batch Details & Roster"
            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(b)}
            aria-label={`Edit ${b.name}`}
            title="Edit Batch"
            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(b._id)}
            aria-label={`Delete ${b.name}`}
            title="Delete Batch"
            className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ]

  const rosterStudentIds = new Set(
    roster.map((item) => item.student?._id || item.student || item._id)
  )
  const availableStudents = allStudents.filter((st) => {
    const id = st.user?._id || st._id
    return id && !rosterStudentIds.has(id)
  })

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Batches & Weekly Timetable"
        description="Schedule cohorts under courses, assign teachers, inspect weekly class slots, and manage student rosters."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Batches' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={openAdd}>
            Create Batch
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          variant="pills"
          activeTab={viewMode}
          onChange={setViewMode}
          tabs={[
            { id: 'list', label: 'All Batches', icon: Layers, count: filteredBatches.length },
            { id: 'timetable', label: 'Weekly Timetable', icon: Calendar },
          ]}
        />
        <div className="sm:w-72">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter batches..."
            ariaLabel="Filter batches"
          />
        </div>
      </div>

      {viewMode === 'list' ? (
        <DataTable
          columns={columns}
          data={filteredBatches}
          loading={loading}
          error={error}
          onRetry={() => {
            setLoading(true)
            fetchBatches()
          }}
          onRowClick={openView}
          emptyState={{
            icon: Layers,
            title: search ? 'No matching batches' : 'No batches created yet',
            description: search
              ? 'Try another batch name, code, or course.'
              : 'Create your first batch to assign a teacher and enroll students.',
            action: search ? 'Clear Search' : 'Create Batch',
            onAction: search ? () => setSearch('') : openAdd,
          }}
          mobileRender={(b) => (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-gray-900">{b.name}</p>
                  <p className="font-mono text-xs text-primary-700 font-semibold">{b.batchCode}</p>
                </div>
                <StatusBadge status={b.isActive ? 'active' : 'inactive'} />
              </div>
              <p className="text-xs text-gray-500">
                {b.course?.name || '—'} • {b.teacher?.name || 'Unassigned'}
              </p>
              <div className="flex items-center justify-between text-xs text-gray-600 pt-1" onClick={(e) => e.stopPropagation()}>
                <span className="tabular-nums font-medium">{b.enrolledCount ?? 0} / {b.maxStudents || 50} seats</span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="xs" onClick={() => openEdit(b)}>Edit</Button>
                  <Button variant="ghost" size="xs" className="text-rose-600" onClick={() => setConfirmDelete(b._id)}>Delete</Button>
                </div>
              </div>
            </div>
          )}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {WEEK_DAYS.map((day) => {
            const dayBatches = filteredBatches.filter(
              (b) => b.isActive !== false && (b.scheduleDays || []).includes(day)
            )
            return (
              <Card key={day} className="p-3.5 space-y-3 bg-white">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">{day}</h3>
                  <span className="text-[11px] font-semibold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full tabular-nums">
                    {dayBatches.length}
                  </span>
                </div>
                {dayBatches.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-6">No classes</p>
                ) : (
                  <div className="space-y-2">
                    {dayBatches.map((b) => (
                      <button
                        key={b._id}
                        type="button"
                        onClick={() => openView(b)}
                        className="w-full text-left p-2.5 rounded-lg border border-gray-200/80 bg-gray-50/70 hover:bg-primary-50/50 hover:border-primary-300 transition-colors space-y-1"
                      >
                        <p className="text-xs font-semibold text-gray-900 line-clamp-1">{b.name}</p>
                        <p className="text-[11px] font-mono text-primary-700">{b.batchCode}</p>
                        {b.startTimeSlot && (
                          <p className="text-[11px] text-gray-600 flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {b.startTimeSlot}{b.endTimeSlot ? ` - ${b.endTimeSlot}` : ''}
                          </p>
                        )}
                        <p className="text-[11px] text-gray-500 truncate">{b.teacher?.name || 'Unassigned'}</p>
                      </button>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* Create / Edit Batch Modal */}
      <Modal
        isOpen={modal.type === 'add' || modal.type === 'edit'}
        onClose={closeModal}
        title={modal.type === 'add' ? 'Create Batch' : 'Edit Batch'}
        subtitle="Configure course mapping, teacher assignment, capacity, and weekly schedule"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Select
              label="Course"
              required
              error={errors.courseId?.message}
              {...register('courseId', { required: 'Course is required' })}
            >
              <option value="">Select course</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
              ))}
            </Select>
            <Input
              label="Batch Code (Auto-pattern)"
              placeholder="e.g. MERN-APR-2026"
              className="font-mono"
              {...register('batchCode')}
              onChange={(e) => {
                setCodeEditedManually(true)
                setValue('batchCode', e.target.value.toUpperCase())
              }}
            />
            <Input
              label="Batch Name"
              required
              placeholder="e.g. MERN Morning April 2026"
              error={errors.name?.message}
              {...register('name', { required: 'Batch name is required' })}
            />
            <Select label="Primary Subject (Optional)" {...register('subjectId')}>
              <option value="">All / Course-wide</option>
              {filteredSubjects.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </Select>
            <Select label="Assigned Teacher" {...register('teacherId')}>
              <option value="">Select teacher</option>
              {teachers.map((t) => {
                const tid = t.user?._id || t._id
                const tname = t.user?.name || t.name || 'Teacher'
                return <option key={tid} value={tid}>{tname}</option>
              })}
            </Select>
            <Input label="Max Capacity" type="number" min="1" {...register('maxStudents')} />
            <Input label="Start Date" type="date" {...register('startDate')} />
            <Input label="End Date" type="date" {...register('endDate')} />
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-primary-600" aria-hidden="true" /> Class Days &amp; Timing
              </span>
              <div className="flex gap-1.5 text-[11px]">
                <button type="button" onClick={() => setScheduleDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])} className="px-2.5 py-1 bg-white border border-gray-200 rounded-md hover:bg-primary-50">Mon–Fri</button>
                <button type="button" onClick={() => setScheduleDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])} className="px-2.5 py-1 bg-white border border-gray-200 rounded-md hover:bg-primary-50">Mon–Sat</button>
                <button type="button" onClick={() => setScheduleDays(['Sat', 'Sun'])} className="px-2.5 py-1 bg-white border border-gray-200 rounded-md hover:bg-primary-50">Weekends</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEEK_DAYS.map((day) => {
                const active = scheduleDays.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      active ? 'bg-primary-600 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {day}
                  </button>
                )
              })}
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Input label="Start Time" type="time" {...register('startTimeSlot')} />
              <Input label="End Time" type="time" {...register('endTimeSlot')} />
            </div>
            {scheduleDays.length > 0 && (
              <p className="text-xs text-primary-700 font-medium flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                Preview: {scheduleDays.join(', ')} {watchedStartSlot && watchedEndSlot ? `• ${formatTo12Hr(watchedStartSlot)} - ${formatTo12Hr(watchedEndSlot)}` : ''}
              </p>
            )}
          </div>

          <Textarea label="Description" rows={2} {...register('description')} />

          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={closeModal} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              {modal.type === 'add' ? 'Create & Open Roster' : 'Save Batch'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Batch Detail & Enrollment Drawer */}
      <Drawer
        isOpen={modal.type === 'view'}
        onClose={closeModal}
        title={modal.data?.name || 'Batch Details'}
        subtitle={modal.data?.batchCode || ''}
        size="md"
        footer={
          modal.data && (
            <Button variant="primary" size="sm" leftIcon={Pencil} onClick={() => openEdit(modal.data)}>
              Edit Batch
            </Button>
          )
        }
      >
        {modal.data && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['Course', modal.data.course?.name || '—'],
                ['Teacher', modal.data.teacher?.name || 'Unassigned'],
                ['Schedule', modal.data.schedule || '—'],
                ['Capacity', `${roster.length || modal.data.enrolledCount || 0} / ${modal.data.maxStudents || 50}`],
                ['Start Date', modal.data.startDate ? new Date(modal.data.startDate).toLocaleDateString('en-IN') : '—'],
                ['End Date', modal.data.endDate ? new Date(modal.data.endDate).toLocaleDateString('en-IN') : '—'],
              ].map(([k, v]) => (
                <div key={k} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                  <p className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">{k}</p>
                  <p className="text-gray-900 font-medium mt-0.5">{v}</p>
                </div>
              ))}
            </div>

            {/* Quick Enroll Student */}
            <div className="rounded-xl border border-gray-200 p-4 space-y-3 bg-gray-50/50">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-600 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-primary-600" aria-hidden="true" /> Enroll Student into Batch
              </p>
              <div className="flex gap-2">
                <select
                  aria-label="Select student to enroll"
                  value={enrollStudentId}
                  onChange={(e) => setEnrollStudentId(e.target.value)}
                  className="input-field flex-1"
                >
                  <option value="">Choose student...</option>
                  {availableStudents.map((st) => {
                    const u = st.user || st
                    return (
                      <option key={u._id} value={u._id}>
                        {u.name} ({u.studentId || u.email})
                      </option>
                    )
                  })}
                </select>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!enrollStudentId}
                  loading={enrolling}
                  onClick={handleEnrollStudent}
                >
                  Enroll
                </Button>
              </div>
            </div>

            {/* Enrolled Student Roster */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Enrolled Roster ({roster.length})
                </h3>
              </div>

              {rosterLoading ? (
                <div className="space-y-2">
                  {[...Array(3)].map((_, i) => <div key={i} className="h-12 skeleton" />)}
                </div>
              ) : roster.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No students enrolled yet"
                  description="Use the selector above to enroll students into this batch."
                  compact
                />
              ) : (
                <div className="divide-y divide-gray-100 border border-gray-200/80 rounded-xl overflow-hidden">
                  {roster.map((item) => {
                    const stu = item.student && typeof item.student === 'object' ? item.student : item
                    return (
                      <div key={stu._id} className="flex items-center justify-between gap-3 px-4 py-3 bg-white">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{stu.name}</p>
                          <p className="text-xs text-gray-500 font-mono truncate">{stu.studentId || stu.email}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveStudent(stu._id)}
                          aria-label={`Remove ${stu.name}`}
                          title="Remove from batch"
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Batch"
        message="Are you sure you want to delete this batch?"
        confirmLabel="Delete Batch"
      />
    </div>
  )
}
