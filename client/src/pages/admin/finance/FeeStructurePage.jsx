import { useState, useEffect, useCallback } from 'react'
import { financeService, courseService } from '../../../services'
import {
  PageHeader, DataTable, Modal, Button, Input, Select, Textarea
} from '../../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Pencil, Layers } from 'lucide-react'
import toast from 'react-hot-toast'

export default function FeeStructurePage() {
  const [structures, setStructures] = useState([])
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  const loadData = useCallback(async () => {
    try {
      const [sRes, cRes] = await Promise.all([
        financeService.getFeeStructures(),
        courseService.getAll(),
      ])
      setStructures(sRes.data?.data || [])
      setCourses(cRes.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load fee structures. Please retry.')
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
  }, [loadData])

  const openModal = (struct = null) => {
    if (struct) {
      reset({
        courseId: struct.course?._id || struct.course || '',
        totalFees: struct.totalFees ?? 0,
        admissionFee: struct.admissionFee ?? 0,
        registrationFee: struct.registrationFee ?? 0,
        installmentOptions: struct.installmentOptions || 3,
        discountPolicy: struct.discountPolicy || '',
        notes: struct.notes || '',
      })
    } else {
      reset({
        courseId: '',
        totalFees: '',
        installmentOptions: 3,
        admissionFee: 500,
        registrationFee: 200,
        discountPolicy: '',
        notes: '',
      })
    }
    setModalOpen(true)
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      await financeService.saveFeeStructure({
        ...data,
        totalFees: Number(data.totalFees),
        admissionFee: Number(data.admissionFee || 0),
        registrationFee: Number(data.registrationFee || 0),
        installmentOptions: Number(data.installmentOptions || 1),
      })
      toast.success('Fee structure saved!')
      setModalOpen(false)
      setLoading(true)
      loadData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving fee structure')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = [
    {
      key: 'course',
      label: 'Course',
      render: (st) => (
        <div>
          <p className="font-semibold text-gray-900">{st.courseName || st.course?.name}</p>
          <p className="text-xs font-mono text-gray-500">{st.course?.code}</p>
        </div>
      ),
    },
    {
      key: 'totalFees',
      label: 'Total Course Fees',
      align: 'right',
      className: 'font-bold text-primary-700 tabular-nums',
      render: (st) => `₹${(st.totalFees || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'admissionFee',
      label: 'Admission Fee',
      align: 'right',
      className: 'text-gray-600 tabular-nums',
      render: (st) => `₹${(st.admissionFee || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'installmentOptions',
      label: 'Installment Options',
      align: 'center',
      render: (st) => (
        <span className="badge badge-purple tabular-nums">{st.installmentOptions} Installments</span>
      ),
    },
    {
      key: 'discountPolicy',
      label: 'Discount Policy',
      className: 'text-xs text-gray-500 max-w-xs truncate',
      render: (st) => st.discountPolicy || '—',
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (st) => (
        <button
          type="button"
          onClick={() => openModal(st)}
          aria-label={`Edit ${st.courseName || st.course?.name}`}
          title="Edit Plan"
          className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
        >
          <Pencil className="w-4 h-4" />
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Course Fee Structures"
        description="Define default course fees, installment plans, and admission charges per course."
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'Finance', to: '/admin/finance' },
          { label: 'Fee Structures' },
        ]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={() => openModal()}>
            Define Course Fees
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={structures}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          loadData()
        }}
        emptyState={{
          icon: Layers,
          title: 'No fee structures defined yet',
          description: 'Configure default fees and installment templates for each course.',
          action: 'Define Course Fees',
          onAction: () => openModal(),
        }}
        mobileRender={(st) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900">{st.courseName || st.course?.name}</p>
                <p className="text-xs font-mono text-gray-500">{st.course?.code}</p>
              </div>
              <span className="font-bold text-primary-700 tabular-nums">
                ₹{(st.totalFees || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>{st.installmentOptions} installments</span>
              <Button variant="ghost" size="xs" onClick={() => openModal(st)}>Edit Plan</Button>
            </div>
          </div>
        )}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Configure Course Fee Plan" size="md">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Select
            label="Select Course"
            required
            error={errors.courseId?.message}
            {...register('courseId', { required: 'Please select a course' })}
          >
            <option value="">Select Course</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Total Course Fee (₹)"
              type="number"
              required
              min="0"
              placeholder="9000"
              error={errors.totalFees?.message}
              {...register('totalFees', { required: 'Total fee is required' })}
            />
            <Select label="Installment Options" {...register('installmentOptions')}>
              <option value={1}>1 (Full One-Time)</option>
              <option value={2}>2 Installments</option>
              <option value={3}>3 Installments</option>
              <option value={4}>4 Installments</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Admission Fee (₹)" type="number" min="0" placeholder="500" {...register('admissionFee')} />
            <Input label="Registration Fee (₹)" type="number" min="0" placeholder="200" {...register('registrationFee')} />
          </div>

          <Input label="Discount Policy" placeholder="e.g. 10% early bird or merit scholarship" {...register('discountPolicy')} />
          <Textarea label="Notes" rows={2} placeholder="Additional payment terms..." {...register('notes')} />

          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              Save Fee Structure
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
