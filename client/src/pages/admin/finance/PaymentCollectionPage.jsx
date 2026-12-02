import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { financeService, studentService } from '../../../services'
import FeeReceiptModal from '../../../components/finance/FeeReceiptModal'
import { PageHeader, Card, StatusBadge, Button, Input, Select } from '../../../components/ui'
import { useForm } from 'react-hook-form'
import { CreditCard, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function PaymentCollectionPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialStudentId = searchParams.get('studentId') || ''

  const [students, setStudents] = useState([])
  const [selectedFee, setSelectedFee] = useState(null)
  const [loading, setLoading] = useState(false)
  const [receiptModal, setReceiptModal] = useState({ open: false, payment: null })

  const { register, handleSubmit, reset, setValue, watch } = useForm({
    defaultValues: {
      studentId: initialStudentId,
      paymentMode: 'UPI',
      paymentDate: new Date().toISOString().split('T')[0],
    },
  })

  const selectedStudentId = watch('studentId')

  useEffect(() => {
    studentService.getAll({ limit: 200 }).then((res) => {
      setStudents(res.data?.data?.students || [])
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (!selectedStudentId) {
      setSelectedFee(null)
      return
    }
    let active = true
    financeService
      .getStudentFeeById(selectedStudentId)
      .then((res) => {
        if (!active) return
        const fee = res.data?.data?.feeRecord || null
        setSelectedFee(fee)
        setValue('amount', fee ? fee.remainingBalance : 0)
      })
      .catch(() => {
        if (active) setSelectedFee(null)
      })
    return () => { active = false }
  }, [selectedStudentId, setValue])

  const onSubmit = async (data) => {
    if (!selectedFee) {
      toast.error('No fee record found for this student. Assign a course fee first.')
      return
    }

    setLoading(true)
    try {
      const res = await financeService.collectPayment({
        studentId: data.studentId,
        courseId: selectedFee.course?._id || selectedFee.course,
        amount: Number(data.amount),
        paymentMode: data.paymentMode,
        transactionId: data.transactionId,
        notes: data.notes,
        paymentDate: data.paymentDate,
      })
      toast.success('Fee collected and receipt generated!')
      setReceiptModal({ open: true, payment: res.data?.data?.payment })
      reset({
        studentId: '',
        paymentMode: 'UPI',
        paymentDate: new Date().toISOString().split('T')[0],
      })
      setSelectedFee(null)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment collection failed')
    } finally {
      setLoading(false)
    }
  }

  const pendingInstallments = (selectedFee?.installmentSchedule || []).filter(
    (inst) => inst.status !== 'Paid'
  )

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <PageHeader
        title="Fee Collection Counter"
        description="Record student cash, UPI, or bank fee payments and issue authentic receipts."
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'Finance', to: '/admin/finance' },
          { label: 'Collect Fee' },
        ]}
      />

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <Select label="Select Student" required {...register('studentId', { required: 'Please select a student' })}>
            <option value="">Search &amp; Select Student...</option>
            {students.map((st) => (
              <option key={st.user?._id || st._id} value={st.user?._id || st._id}>
                {st.user?.name || st.name} ({st.user?.studentId || st.studentId || st.email})
              </option>
            ))}
          </Select>

          {selectedStudentId && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-4">
              {selectedFee ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-3">
                    <div>
                      <span className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">Course</span>
                      <p className="font-bold text-gray-900 text-sm">{selectedFee.course?.name}</p>
                    </div>
                    <StatusBadge status={selectedFee.paymentStatus} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-white p-2.5 rounded-lg border border-gray-200">
                      <span className="text-gray-500">Final Fees</span>
                      <p className="font-bold text-gray-900 text-sm tabular-nums mt-0.5">
                        ₹{selectedFee.finalPayable?.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-gray-200">
                      <span className="text-gray-500">Paid So Far</span>
                      <p className="font-bold text-emerald-700 text-sm tabular-nums mt-0.5">
                        ₹{selectedFee.amountPaid?.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-gray-200">
                      <span className="text-gray-500">Remaining Due</span>
                      <p className="font-bold text-rose-600 text-sm tabular-nums mt-0.5">
                        ₹{selectedFee.remainingBalance?.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {pendingInstallments.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                        Quick-fill Pending Installment
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {pendingInstallments.map((inst) => (
                          <button
                            key={inst.installmentNo}
                            type="button"
                            onClick={() => {
                              const capped = Math.min(inst.amount, selectedFee.remainingBalance)
                              setValue('amount', capped)
                              setValue('notes', `Installment #${inst.installmentNo}`)
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-gray-200 hover:border-primary-400 hover:bg-primary-50 transition-colors tabular-nums"
                          >
                            Inst #{inst.installmentNo}: ₹{inst.amount?.toLocaleString('en-IN')}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setValue('amount', selectedFee.remainingBalance)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100 transition-colors tabular-nums"
                        >
                          Full Balance (₹{selectedFee.remainingBalance?.toLocaleString('en-IN')})
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 text-amber-800 text-xs">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span>No fee record assigned to this student yet.</span>
                  </div>
                  <Button variant="secondary" size="xs" onClick={() => navigate('/admin/finance/students')}>
                    Assign Student Fee
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Collection Amount (₹)"
              type="number"
              required
              min={1}
              max={selectedFee?.remainingBalance}
              placeholder="Enter amount"
              className="text-lg font-bold text-primary-700 tabular-nums"
              {...register('amount', { required: 'Amount is required', min: 1 })}
            />
            <Input
              label="Payment Date"
              type="date"
              required
              {...register('paymentDate', { required: true })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Payment Mode" required {...register('paymentMode', { required: true })}>
              <option value="UPI">UPI (Google Pay, PhonePe, Paytm)</option>
              <option value="Cash">Cash (Office Counter)</option>
              <option value="Bank Transfer">Bank Transfer (IMPS / NEFT)</option>
              <option value="Card">Debit / Credit Card</option>
              <option value="Other">Other Mode</option>
            </Select>
            <Input
              label="Transaction ID / Reference"
              placeholder="e.g. UPI-9988776655"
              className="font-mono"
              {...register('transactionId')}
            />
          </div>

          <Input
            label="Notes / Remarks"
            placeholder="e.g. Received 2nd installment for MERN stack course"
            {...register('notes')}
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              leftIcon={CreditCard}
              loading={loading}
              disabled={!selectedFee || selectedFee.remainingBalance <= 0}
              className="w-full"
            >
              Collect Payment &amp; Print Receipt
            </Button>
          </div>
        </form>
      </Card>

      <FeeReceiptModal
        isOpen={receiptModal.open}
        onClose={() => setReceiptModal({ open: false, payment: null })}
        payment={receiptModal.payment}
      />
    </div>
  )
}
