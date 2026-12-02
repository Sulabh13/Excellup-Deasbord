import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { studentService, courseService, batchService } from '../../services'
import {
  PageHeader, Card, DataTable, Drawer, Modal, ConfirmDialog,
  SearchInput, StatusBadge, Button, Input, Select
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Eye, Pencil, Trash2, GraduationCap, RotateCcw, CreditCard } from 'lucide-react'
import toast from 'react-hot-toast'

const PAGE_LIMIT = 10

const modeBadgeClass = (mode) => {
  if (mode === 'online') return 'bg-indigo-50 text-indigo-700 border border-indigo-200'
  if (mode === 'hybrid') return 'bg-primary-50 text-primary-700 border border-primary-200'
  return 'bg-slate-100 text-slate-700 border border-slate-200'
}

export default function StudentsPage() {
  const navigate = useNavigate()
  const [students, setStudents] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ batchId: '', courseId: '', status: '', learningMode: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [modal, setModal] = useState({ type: null, data: null }) // type: add|edit|view
  const [attendanceSummary, setAttendanceSummary] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [courses, setCourses] = useState([])
  const [batches, setBatches] = useState([])

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm()
  const selectedModalCourseId = watch('courseId')
  const selectedCourseObj = courses.find((c) => c._id === selectedModalCourseId)
  const previewTag = selectedCourseObj?.code
    ? String(selectedCourseObj.code).split('-')[0].replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6)
    : 'COURSE'
  const idPreviewPrefix = `EX${String(new Date().getFullYear()).slice(-2)}${previewTag}0001+`

  const fetchStudents = useCallback(async () => {
    try {
      const res = await studentService.getAll({
        page,
        limit: PAGE_LIMIT,
        search,
        ...filters,
        course: filters.courseId,
        batch: filters.batchId,
      })
      const payload = res.data?.data
      const list = Array.isArray(payload) ? payload : payload?.students || []
      const totalCount = res.data?.total || payload?.pagination?.total || list.length
      setStudents(list)
      setTotal(totalCount)
      setError('')
    } catch {
      setError('Failed to load students. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [page, search, filters])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchStudents()
    })
    return () => { active = false }
  }, [fetchStudents])

  useEffect(() => {
    courseService.getAll().then((r) => setCourses(r.data.data || [])).catch(() => {})
    batchService.getAll().then((r) => setBatches(r.data.data || [])).catch(() => {})
  }, [])

  const handleSearchChange = (val) => {
    setPage(1)
    setLoading(true)
    setSearch(val)
  }

  const updateFilter = (key, val) => {
    setPage(1)
    setLoading(true)
    setFilters((f) => ({ ...f, [key]: val }))
  }

  const clearFilters = () => {
    setPage(1)
    setLoading(true)
    setSearch('')
    setFilters({ batchId: '', courseId: '', status: '', learningMode: '' })
  }

  const hasActiveFilters = Boolean(
    search || filters.batchId || filters.courseId || filters.status || filters.learningMode
  )

  const openAdd = () => {
    reset({ learningMode: 'offline' })
    setModal({ type: 'add', data: null })
  }

  const openEdit = (item) => {
    const s = item.user || item
    const profile = item.user ? item : item.profile || {}
    setModal({ type: 'edit', data: item })
    setValue('name', s.name || '')
    setValue('email', s.email || '')
    setValue('phone', profile.phone || '')
    setValue('courseId', profile.course?._id || profile.course || '')
    setValue('batchId', profile.batch?._id || profile.batch || '')
    setValue('guardianName', profile.guardianName || '')
    setValue('address', profile.address || '')
    setValue('learningMode', profile.learningMode || 'offline')
  }

  const openView = async (item) => {
    setModal({ type: 'view', data: item })
    setAttendanceSummary(null)
    const sId = (item.user || item)?._id
    if (sId) {
      try {
        const res = await studentService.getAttendanceSummary(sId)
        setAttendanceSummary(res.data?.data || null)
      } catch {
        // Non-blocking enrichment
      }
    }
  }

  const closeModal = () => setModal({ type: null, data: null })

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const payload = {
        ...data,
        course: data.courseId || data.course,
        batch: data.batchId || data.batch,
      }
      if (modal.type === 'add') {
        await studentService.create(payload)
        toast.success('Student created successfully!')
      } else {
        const targetId = modal.data.user?._id || modal.data._id
        await studentService.update(targetId, payload)
        toast.success('Student updated!')
      }
      closeModal()
      setLoading(true)
      fetchStudents()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving student')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await studentService.delete(confirmDelete)
      toast.success('Student deleted')
      setConfirmDelete(null)
      setLoading(true)
      fetchStudents()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete')
    } finally {
      setDeleting(false)
    }
  }

  const extractStudent = (item) => {
    const s = item.user || item
    const profile = item.user ? item : item.profile || {}
    return {
      sId: s._id || item._id,
      name: s.name || 'Student',
      email: s.email || '—',
      studentId: s.studentId || profile.studentId || '—',
      batchName: profile.batch?.name || '—',
      courseName: profile.course?.name || '—',
      mode: profile.learningMode || 'offline',
      isActive: s.isActive !== undefined ? s.isActive : profile.status === 'active',
      phone: profile.phone || '—',
      guardian: profile.guardianName || '—',
      address: profile.address || '—',
      enrolledDate: profile.enrollmentDate
        ? new Date(profile.enrollmentDate).toLocaleDateString('en-IN')
        : '—',
    }
  }

  const columns = [
    {
      key: 'student',
      label: 'Student',
      render: (item) => {
        const info = extractStudent(item)
        return (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-semibold text-sm flex-shrink-0">
              {info.name[0]?.toUpperCase() || 'S'}
            </div>
            <div className="min-w-0">
              <p className="font-medium text-gray-900 truncate">{info.name}</p>
              <p className="text-xs text-gray-500 truncate">{info.email}</p>
            </div>
          </div>
        )
      },
    },
    {
      key: 'studentId',
      label: 'Student ID',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell font-mono text-xs text-gray-600',
      render: (item) => extractStudent(item).studentId,
    },
    {
      key: 'batch',
      label: 'Batch',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-600',
      render: (item) => extractStudent(item).batchName,
    },
    {
      key: 'course',
      label: 'Course',
      headerClassName: 'hidden lg:table-cell',
      className: 'hidden lg:table-cell text-gray-600',
      render: (item) => extractStudent(item).courseName,
    },
    {
      key: 'mode',
      label: 'Mode',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell',
      render: (item) => {
        const { mode } = extractStudent(item)
        return (
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${modeBadgeClass(mode)}`}>
            {mode}
          </span>
        )
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (item) => <StatusBadge status={extractStudent(item).isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (item) => {
        const info = extractStudent(item)
        return (
          <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => openView(item)}
              aria-label={`View ${info.name}`}
              title="View Profile"
              className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openEdit(item)}
              aria-label={`Edit ${info.name}`}
              title="Edit Student"
              className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(info.sId)}
              aria-label={`Delete ${info.name}`}
              title="Delete Student"
              className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )
      },
    },
  ]

  const viewInfo = modal.type === 'view' && modal.data ? extractStudent(modal.data) : null

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Students"
        description={`${total} registered student${total === 1 ? '' : 's'} across offline, online, and hybrid tracks`}
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Students' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={openAdd}>
            Add Student
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <SearchInput
              value={search}
              onChange={handleSearchChange}
              placeholder="Search by name, email, or Student ID..."
              ariaLabel="Search students"
            />
          </div>
          <select
            aria-label="Filter by course"
            className="input-field"
            value={filters.courseId}
            onChange={(e) => updateFilter('courseId', e.target.value)}
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by batch"
            className="input-field"
            value={filters.batchId}
            onChange={(e) => updateFilter('batchId', e.target.value)}
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            className="input-field"
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            aria-label="Filter by learning mode"
            className="input-field"
            value={filters.learningMode}
            onChange={(e) => updateFilter('learningMode', e.target.value)}
          >
            <option value="">All Modes</option>
            <option value="offline">Offline</option>
            <option value="online">Online</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-500">Showing filtered results ({total})</span>
            <Button variant="ghost" size="xs" leftIcon={RotateCcw} onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </Card>

      {/* Responsive Table + Mobile Cards */}
      <DataTable
        columns={columns}
        data={students}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          fetchStudents()
        }}
        onRowClick={openView}
        emptyState={{
          icon: GraduationCap,
          title: hasActiveFilters ? 'No matching students' : 'No students registered yet',
          description: hasActiveFilters
            ? 'Adjust your search or filters to find students.'
            : 'Add your first student to enroll them into a course and batch.',
          action: hasActiveFilters ? 'Reset Filters' : 'Add Student',
          onAction: hasActiveFilters ? clearFilters : openAdd,
        }}
        pagination={{
          currentPage: page,
          totalPages: Math.ceil(total / PAGE_LIMIT),
          onPageChange: (nextPage) => {
            setLoading(true)
            setPage(nextPage)
          },
        }}
        mobileRender={(item) => {
          const info = extractStudent(item)
          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                    {info.name[0]?.toUpperCase() || 'S'}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">{info.name}</p>
                    <p className="text-xs text-gray-500 font-mono">{info.studentId}</p>
                  </div>
                </div>
                <StatusBadge status={info.isActive ? 'active' : 'inactive'} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 bg-gray-50 rounded-lg p-2.5">
                <div><span className="text-gray-400">Course:</span> {info.courseName}</div>
                <div><span className="text-gray-400">Batch:</span> {info.batchName}</div>
              </div>
              <div className="flex items-center justify-between pt-1" onClick={(e) => e.stopPropagation()}>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${modeBadgeClass(info.mode)}`}>
                  {info.mode}
                </span>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="xs" onClick={() => openEdit(item)}>Edit</Button>
                  <Button variant="ghost" size="xs" className="text-rose-600" onClick={() => setConfirmDelete(info.sId)}>Delete</Button>
                </div>
              </div>
            </div>
          )
        }}
      />

      {/* Add/Edit Modal */}
      <Modal
        isOpen={modal.type === 'add' || modal.type === 'edit'}
        onClose={closeModal}
        title={modal.type === 'add' ? 'Add New Student' : 'Edit Student'}
        subtitle="Account credentials, academic track, and batch enrollment"
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              placeholder="Student name"
              error={errors.name?.message}
              {...register('name', { required: 'Name is required' })}
            />
            <Input
              label="Email"
              type="email"
              required
              placeholder="email@example.com"
              error={errors.email?.message}
              {...register('email', { required: 'Email is required' })}
            />
            {modal.type === 'add' && (
              <Input
                label="Password"
                type="password"
                required
                placeholder="Minimum 6 characters"
                error={errors.password?.message}
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 6, message: 'Min 6 characters' },
                })}
              />
            )}
            <Input label="Phone" placeholder="Phone number" {...register('phone')} />
            <Select
              label="Course"
              required
              error={errors.courseId?.message}
              {...register('courseId', { required: 'Course is required' })}
            >
              <option value="">Select course</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </Select>
            <Select
              label="Batch"
              required
              error={errors.batchId?.message}
              {...register('batchId', { required: 'Batch is required' })}
            >
              <option value="">Select batch</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </Select>
            <Input label="Guardian Name" placeholder="Parent / Guardian name" {...register('guardianName')} />
            <Select label="Learning Mode" required {...register('learningMode')}>
              <option value="offline">Offline Student</option>
              <option value="online">Online Student</option>
              <option value="hybrid">Hybrid (Offline + Online)</option>
            </Select>
            <div className="sm:col-span-2">
              <Input label="Address" placeholder="Residential address" {...register('address')} />
            </div>
            {modal.type === 'add' && (
              <div className="sm:col-span-2 rounded-xl bg-primary-50/70 border border-primary-100 px-3.5 py-2.5 text-xs text-primary-800 flex items-center justify-between gap-2">
                <span>Enrollment / Student ID Format (per course across all batches):</span>
                <span className="font-mono font-bold text-primary-900">{idPreviewPrefix}</span>
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={closeModal} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              {modal.type === 'add' ? 'Create Student' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Slide-over Student Profile Drawer */}
      <Drawer
        isOpen={modal.type === 'view'}
        onClose={closeModal}
        title={viewInfo?.name || 'Student Profile'}
        subtitle={viewInfo ? `Student ID: ${viewInfo.studentId}` : ''}
        footer={
          viewInfo && (
            <>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={CreditCard}
                onClick={() => {
                  closeModal()
                  navigate('/admin/finance/students')
                }}
              >
                Student Fees
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={Pencil}
                onClick={() => openEdit(modal.data)}
              >
                Edit Profile
              </Button>
            </>
          )
        }
      >
        {viewInfo && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100">
              <div className="w-14 h-14 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-xl font-bold flex-shrink-0">
                {viewInfo.name[0]?.toUpperCase() || 'S'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-gray-900 text-base truncate">{viewInfo.name}</h3>
                  <StatusBadge status={viewInfo.isActive ? 'active' : 'inactive'} />
                </div>
                <p className="text-xs text-gray-500 mt-0.5 truncate">{viewInfo.email}</p>
                <p className="text-xs font-mono text-primary-700 font-semibold mt-0.5">{viewInfo.studentId}</p>
              </div>
            </div>

            {attendanceSummary && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-gray-200 p-3">
                  <p className="text-[11px] text-gray-500">Attendance</p>
                  <p className="text-lg font-bold text-emerald-700 tabular-nums">
                    {attendanceSummary.percentage ?? 0}%
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 p-3">
                  <p className="text-[11px] text-gray-500">Present</p>
                  <p className="text-lg font-bold text-gray-900 tabular-nums">{attendanceSummary.present ?? 0}</p>
                </div>
                <div className="rounded-xl border border-gray-200 p-3">
                  <p className="text-[11px] text-gray-500">Total Days</p>
                  <p className="text-lg font-bold text-gray-900 tabular-nums">{attendanceSummary.total ?? 0}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                ['Phone', viewInfo.phone],
                ['Course', viewInfo.courseName],
                ['Batch', viewInfo.batchName],
                ['Learning Mode', viewInfo.mode.toUpperCase()],
                ['Guardian', viewInfo.guardian],
                ['Enrolled On', viewInfo.enrolledDate],
              ].map(([label, value]) => (
                <div key={label} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                  <p className="text-[11px] text-gray-500 font-medium uppercase tracking-wider">{label}</p>
                  <p className="text-gray-900 font-medium mt-0.5 break-words">{value}</p>
                </div>
              ))}
              <div className="sm:col-span-2 bg-gray-50 rounded-xl p-3 border border-gray-100">
                <p className="text-[11px] text-gray-500 font-medium uppercase tracking-wider">Address</p>
                <p className="text-gray-900 font-medium mt-0.5">{viewInfo.address}</p>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Student"
        message="Are you sure you want to delete this student? This action cannot be undone."
        confirmLabel="Delete Student"
      />
    </div>
  )
}
