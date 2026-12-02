import { useState, useEffect, useCallback } from 'react'
import { teacherService, batchService } from '../../services'
import {
  PageHeader, Card, DataTable, Drawer, Modal, ConfirmDialog,
  SearchInput, StatusBadge, Button, Input, Select
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Eye, Pencil, Trash2, Users } from 'lucide-react'
import toast from 'react-hot-toast'

const PAGE_LIMIT = 10

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([])
  const [batches, setBatches] = useState([])
  const [selectedBatches, setSelectedBatches] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [modal, setModal] = useState({ type: null, data: null })
  const [confirmDelete, setConfirmDelete] = useState(null)

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm()

  const fetchTeachers = useCallback(async () => {
    try {
      const res = await teacherService.getAll({ page, limit: PAGE_LIMIT, search })
      const payload = res.data?.data
      const list = Array.isArray(payload) ? payload : payload?.teachers || []
      const totalCount = res.data?.total || payload?.pagination?.total || list.length
      setTeachers(list)
      setTotal(totalCount)
      setError('')
    } catch {
      setError('Failed to load teachers. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchTeachers()
    })
    return () => { active = false }
  }, [fetchTeachers])

  useEffect(() => {
    batchService.getAll().then((r) => setBatches(r.data.data || [])).catch(() => {})
  }, [])

  const openAdd = () => {
    reset({ salary: 0, salaryType: 'monthly', experience: 0 })
    setSelectedBatches([])
    setModal({ type: 'add', data: null })
  }

  const openEdit = (t) => {
    setModal({ type: 'edit', data: t })
    setValue('name', t.user?.name || t.name || '')
    setValue('email', t.user?.email || t.email || '')
    setValue('phone', t.phone || t.profile?.phone || '')
    setValue('qualification', t.qualification || t.profile?.qualification || '')
    setValue('experience', t.experience ?? t.profile?.experience ?? 0)
    setValue('salary', t.salary ?? 0)
    setValue('salaryType', t.salaryType || 'monthly')
    const assigned = (t.assignedBatches || []).map((b) => b._id || b)
    setSelectedBatches(assigned)
  }

  const closeModal = () => {
    setModal({ type: null, data: null })
    setSelectedBatches([])
    reset()
  }

  const toggleBatch = (batchId) => {
    setSelectedBatches((prev) =>
      prev.includes(batchId) ? prev.filter((id) => id !== batchId) : [...prev, batchId]
    )
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const payload = {
        ...data,
        salary: Number(data.salary || 0),
        experience: Number(data.experience || 0),
        assignedBatches: selectedBatches,
      }
      const targetId = modal.data?.user?._id || modal.data?._id
      if (modal.type === 'add') {
        await teacherService.create(payload)
        toast.success('Teacher created!')
      } else {
        await teacherService.update(targetId, payload)
        toast.success('Teacher updated!')
      }
      closeModal()
      setLoading(true)
      fetchTeachers()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving teacher')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await teacherService.delete(confirmDelete)
      toast.success('Teacher deactivated')
      setConfirmDelete(null)
      setLoading(true)
      fetchTeachers()
    } catch {
      toast.error('Failed to delete teacher')
    } finally {
      setDeleting(false)
    }
  }

  const extractTeacher = (t) => ({
    teacherId: t.user?._id || t._id,
    name: t.user?.name || t.name || 'Teacher',
    email: t.user?.email || t.email || '—',
    phone: t.phone || '—',
    qual: t.qualification || '—',
    exp: t.experience ?? 0,
    salary: t.salary ?? 0,
    salaryType: t.salaryType || 'monthly',
    isActive: t.user ? t.user.isActive : t.status === 'active',
    assignedList: t.assignedBatches || [],
  })

  const columns = [
    {
      key: 'teacher',
      label: 'Teacher',
      render: (t) => {
        const info = extractTeacher(t)
        return (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-semibold text-sm flex-shrink-0">
              {info.name[0]?.toUpperCase() || 'T'}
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
      key: 'batches',
      label: 'Assigned Batches',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell',
      render: (t) => {
        const { assignedList } = extractTeacher(t)
        if (assignedList.length === 0) {
          return <span className="text-xs text-gray-400">Unassigned</span>
        }
        return (
          <div className="flex flex-wrap gap-1">
            {assignedList.map((b) => (
              <span
                key={b._id || b}
                className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md font-medium"
              >
                {b.name || b.batchCode || 'Batch'}
              </span>
            ))}
          </div>
        )
      },
    },
    {
      key: 'salary',
      label: 'Salary',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell font-semibold text-gray-800 tabular-nums',
      render: (t) => {
        const { salary, salaryType } = extractTeacher(t)
        if (!salary) return '—'
        return (
          <span>
            ₹{Number(salary).toLocaleString('en-IN')}
            <span className="text-[11px] text-gray-400 font-normal ml-1">/ {salaryType}</span>
          </span>
        )
      },
    },
    {
      key: 'qual',
      label: 'Qualification',
      headerClassName: 'hidden lg:table-cell',
      className: 'hidden lg:table-cell text-gray-600',
      render: (t) => extractTeacher(t).qual,
    },
    {
      key: 'status',
      label: 'Status',
      render: (t) => <StatusBadge status={extractTeacher(t).isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (t) => {
        const info = extractTeacher(t)
        return (
          <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setModal({ type: 'view', data: t })}
              aria-label={`View ${info.name}`}
              title="View Profile"
              className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openEdit(t)}
              aria-label={`Edit ${info.name}`}
              title="Edit Teacher"
              className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(info.teacherId)}
              aria-label={`Delete ${info.name}`}
              title="Deactivate Teacher"
              className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )
      },
    },
  ]

  const viewInfo = modal.type === 'view' && modal.data ? extractTeacher(modal.data) : null

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Teachers"
        description={`${total} faculty member${total === 1 ? '' : 's'} • Manage batch assignments and compensation`}
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Teachers' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={openAdd}>
            Add Teacher
          </Button>
        }
      />

      <Card className="p-4">
        <SearchInput
          value={search}
          onChange={(val) => {
            setPage(1)
            setLoading(true)
            setSearch(val)
          }}
          placeholder="Search teachers by name or email..."
          ariaLabel="Search teachers"
        />
      </Card>

      <DataTable
        columns={columns}
        data={teachers}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          fetchTeachers()
        }}
        onRowClick={(t) => setModal({ type: 'view', data: t })}
        emptyState={{
          icon: Users,
          title: search ? 'No matching teachers' : 'No teachers added yet',
          description: search
            ? 'Try a different name or email address.'
            : 'Add your faculty members and assign them to batches.',
          action: search ? 'Clear Search' : 'Add Teacher',
          onAction: search
            ? () => {
                setPage(1)
                setLoading(true)
                setSearch('')
              }
            : openAdd,
        }}
        pagination={{
          currentPage: page,
          totalPages: Math.ceil(total / PAGE_LIMIT),
          onPageChange: (nextPage) => {
            setLoading(true)
            setPage(nextPage)
          },
        }}
        mobileRender={(t) => {
          const info = extractTeacher(t)
          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                    {info.name[0]?.toUpperCase() || 'T'}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">{info.name}</p>
                    <p className="text-xs text-gray-500 truncate">{info.email}</p>
                  </div>
                </div>
                <StatusBadge status={info.isActive ? 'active' : 'inactive'} />
              </div>
              <div className="flex items-center justify-between text-xs text-gray-600">
                <span>{info.assignedList.length} batch(es)</span>
                <span className="font-semibold tabular-nums">
                  {info.salary > 0 ? `₹${Number(info.salary).toLocaleString('en-IN')} / ${info.salaryType}` : 'Salary not set'}
                </span>
              </div>
              <div className="flex justify-end gap-1 pt-1" onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="xs" onClick={() => openEdit(t)}>Edit</Button>
                <Button variant="ghost" size="xs" className="text-rose-600" onClick={() => setConfirmDelete(info.teacherId)}>Delete</Button>
              </div>
            </div>
          )
        }}
      />

      {/* Add/Edit Modal */}
      <Modal
        isOpen={modal.type === 'add' || modal.type === 'edit'}
        onClose={closeModal}
        title={modal.type === 'add' ? 'Add Teacher' : 'Edit Teacher'}
        subtitle="Profile details, compensation, and assigned batches"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              placeholder="Teacher name"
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
            <Input label="Qualification" placeholder="e.g. B.Tech CS" {...register('qualification')} />
            <Input label="Experience (Years)" type="number" min="0" placeholder="e.g. 3" {...register('experience')} />
            <Input label="Salary (₹)" type="number" min="0" placeholder="e.g. 25000" {...register('salary')} />
            <Select label="Salary Basis" {...register('salaryType')}>
              <option value="monthly">Monthly</option>
              <option value="per-batch">Per Batch</option>
              <option value="hourly">Hourly</option>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Assign Batches (Select single or multiple)
            </label>
            {batches.length === 0 ? (
              <p className="text-xs text-gray-400">No batches created yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2.5 border border-gray-200 rounded-xl bg-gray-50">
                {batches.map((b) => {
                  const checked = selectedBatches.includes(b._id)
                  return (
                    <label
                      key={b._id}
                      className={`flex items-center gap-2 p-2.5 rounded-lg cursor-pointer text-xs border transition-colors ${
                        checked
                          ? 'bg-primary-50 border-primary-300 text-primary-900 font-semibold'
                          : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBatch(b._id)}
                        className="w-4 h-4 text-primary-600 rounded"
                      />
                      <span className="truncate">{b.name} ({b.batchCode})</span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={closeModal} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              {modal.type === 'add' ? 'Create Teacher' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Teacher Profile Drawer */}
      <Drawer
        isOpen={modal.type === 'view'}
        onClose={closeModal}
        title={viewInfo?.name || 'Teacher Profile'}
        subtitle={viewInfo?.email || ''}
        footer={
          viewInfo && (
            <Button variant="primary" size="sm" leftIcon={Pencil} onClick={() => openEdit(modal.data)}>
              Edit Teacher
            </Button>
          )
        }
      >
        {viewInfo && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100">
              <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xl font-bold flex-shrink-0">
                {viewInfo.name[0]?.toUpperCase() || 'T'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-gray-900 text-base truncate">{viewInfo.name}</h3>
                  <StatusBadge status={viewInfo.isActive ? 'active' : 'inactive'} />
                </div>
                <p className="text-xs text-gray-500 mt-0.5 truncate">{viewInfo.email}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                ['Phone', viewInfo.phone],
                ['Qualification', viewInfo.qual],
                ['Experience', `${viewInfo.exp} years`],
                [
                  'Compensation',
                  viewInfo.salary > 0
                    ? `₹${Number(viewInfo.salary).toLocaleString('en-IN')} / ${viewInfo.salaryType}`
                    : 'Not configured',
                ],
              ].map(([k, v]) => (
                <div key={k} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                  <p className="text-[11px] text-gray-500 font-medium uppercase tracking-wider">{k}</p>
                  <p className="text-gray-900 font-medium mt-0.5">{v}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Assigned Batches ({viewInfo.assignedList.length})
              </p>
              {viewInfo.assignedList.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No batches assigned yet.</p>
              ) : (
                <div className="space-y-2">
                  {viewInfo.assignedList.map((b) => (
                    <div key={b._id || b} className="flex items-center justify-between p-3 rounded-xl border border-gray-200/80 bg-white">
                      <span className="text-sm font-medium text-gray-900">{b.name || 'Batch'}</span>
                      {b.batchCode && (
                        <span className="font-mono text-xs text-primary-700 font-semibold">{b.batchCode}</span>
                      )}
                    </div>
                  ))}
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
        title="Deactivate Teacher"
        message="Are you sure you want to deactivate this teacher account?"
        confirmLabel="Deactivate"
      />
    </div>
  )
}
