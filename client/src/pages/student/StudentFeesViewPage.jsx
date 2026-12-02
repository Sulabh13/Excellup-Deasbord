import { useState, useEffect, useCallback } from 'react'
import { financeService } from '../../services'
import FeeReceiptModal from '../../components/finance/FeeReceiptModal'
import {
  PageHeader, StatsCard, Card, DataTable, StatusBadge, Button,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { CreditCard, FileText, Wallet, CheckCircle2, AlertCircle } from 'lucide-react'

export default function StudentFeesViewPage() {
  const [data, setData] = useState(null)
  const [selectedFeeId, setSelectedFeeId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [receiptModal, setReceiptModal] = useState({ open: false, payment: null })

  const loadFees = useCallback(async () => {
    try {
      const res = await financeService.getMyFees()
      const payload = res.data?.data
      setData(payload)
      const list = payload?.feeRecords || (payload?.feeRecord ? [payload.feeRecord] : [])
      if (list.length > 0) setSelectedFeeId((prev) => prev || list[0]._id)
      setError('')
    } catch {
      setError('Failed to load fee details. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadFees()
    })
    return () => { active = false }
  }, [loadFees])

  if (loading) return <LoadingSkeleton variant="page" />

  if (error && !data) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="My Fees & Receipts" description="Course fee schedule and payment receipts" />
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadFees()
          }}
        />
      </div>
    )
  }

  const { feeRecord: primaryFee, feeRecords = [], paymentHistory = [] } = data || {}
  const allFees = feeRecords.length > 0 ? feeRecords : primaryFee ? [primaryFee] : []
  const feeRecord = allFees.find((f) => f._id === selectedFeeId) || allFees[0] || null

  if (!feeRecord) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="My Fees & Receipts" description="Course fee schedule and payment receipts" />
        <Card>
          <EmptyState
            icon={CreditCard}
            title="No fee record assigned"
            description="Your course fee details have not been assigned yet. Contact the Excellup office if you have questions."
          />
        </Card>
      </div>
    )
  }

  const installmentColumns = [
    {
      key: 'installmentNo',
      label: 'Installment',
      className: 'font-semibold text-gray-900',
      render: (inst) => `Installment #${inst.installmentNo}`,
    },
    {
      key: 'amount',
      label: 'Amount (₹)',
      align: 'right',
      className: 'font-bold text-gray-900 tabular-nums',
      render: (inst) => `₹${inst.amount?.toLocaleString('en-IN')}`,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      className: 'text-gray-600 tabular-nums',
      render: (inst) => new Date(inst.dueDate).toLocaleDateString('en-IN'),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (inst) => <StatusBadge status={inst.status} />,
    },
  ]

  const paymentColumns = [
    {
      key: 'receiptNumber',
      label: 'Receipt Number',
      className: 'font-mono font-bold text-primary-700',
    },
    {
      key: 'paymentDate',
      label: 'Date',
      className: 'text-gray-600 tabular-nums',
      render: (pay) => new Date(pay.paymentDate).toLocaleDateString('en-IN'),
    },
    {
      key: 'amountPaid',
      label: 'Amount (₹)',
      align: 'right',
      className: 'font-bold text-emerald-700 tabular-nums',
      render: (pay) => `₹${pay.amountPaid?.toLocaleString('en-IN')}`,
    },
    {
      key: 'paymentMode',
      label: 'Payment Mode',
      className: 'text-gray-600',
      render: (pay) => `${pay.paymentMode}${pay.transactionId ? ` (${pay.transactionId})` : ''}`,
    },
    {
      key: 'action',
      label: 'Receipt',
      align: 'right',
      render: (pay) => (
        <Button
          variant="primary"
          size="xs"
          leftIcon={FileText}
          onClick={() => setReceiptModal({ open: true, payment: pay })}
        >
          View / Print
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="My Fees & Receipts"
        description="Review your course fee breakdown, installment due dates, and download payment receipts."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'My Fees' }]}
        badge={<StatusBadge status={feeRecord.paymentStatus} />}
        actions={
          allFees.length > 1 && (
            <select
              aria-label="Select course fee record"
              value={feeRecord?._id || ''}
              onChange={(e) => setSelectedFeeId(e.target.value)}
              className="input-field w-full sm:w-64"
            >
              {allFees.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.course?.name || 'Course'} ({f.paymentStatus})
                </option>
              ))}
            </select>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Course Fees"
          value={`₹${feeRecord.finalPayable?.toLocaleString('en-IN')}`}
          subtitle={feeRecord.discount > 0 ? `Includes ₹${feeRecord.discount.toLocaleString('en-IN')} discount` : feeRecord.course?.name}
          icon={Wallet}
          color="purple"
        />
        <StatsCard
          title="Amount Paid"
          value={`₹${feeRecord.amountPaid?.toLocaleString('en-IN')}`}
          subtitle="Cleared so far"
          icon={CheckCircle2}
          color="green"
        />
        <StatsCard
          title="Remaining Due"
          value={`₹${feeRecord.remainingBalance?.toLocaleString('en-IN')}`}
          subtitle={feeRecord.dueDate ? `Due ${new Date(feeRecord.dueDate).toLocaleDateString('en-IN')}` : 'Outstanding balance'}
          icon={AlertCircle}
          color={feeRecord.remainingBalance > 0 ? 'red' : 'green'}
        />
        <StatsCard
          title="Receipts Issued"
          value={paymentHistory.length}
          subtitle="Downloadable tax/fee slips"
          icon={FileText}
          color="blue"
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-gray-900">Installment Schedule</h2>
        <DataTable
          columns={installmentColumns}
          data={feeRecord.installmentSchedule || []}
          keyField="installmentNo"
          emptyState={{
            icon: CreditCard,
            title: 'No installment schedule',
            description: 'One-time fee plan applied.',
          }}
          mobileRender={(inst) => (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-gray-900 text-sm">Installment #{inst.installmentNo}</p>
                <p className="text-xs text-gray-500 tabular-nums">
                  Due {new Date(inst.dueDate).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div className="text-right space-y-1">
                <p className="font-bold text-gray-900 tabular-nums">₹{inst.amount?.toLocaleString('en-IN')}</p>
                <StatusBadge status={inst.status} />
              </div>
            </div>
          )}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-gray-900">Payment History &amp; Receipts</h2>
        <DataTable
          columns={paymentColumns}
          data={paymentHistory}
          emptyState={{
            icon: FileText,
            title: 'No payments recorded yet',
            description: 'Receipts will appear here as soon as a payment is collected.',
          }}
          mobileRender={(pay) => (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-bold text-primary-700 text-sm">{pay.receiptNumber}</p>
                  <p className="text-xs text-gray-500 tabular-nums">
                    {new Date(pay.paymentDate).toLocaleDateString('en-IN')} • {pay.paymentMode}
                  </p>
                </div>
                <span className="font-bold text-emerald-700 tabular-nums">
                  ₹{pay.amountPaid?.toLocaleString('en-IN')}
                </span>
              </div>
              <Button
                variant="primary"
                size="xs"
                leftIcon={FileText}
                className="w-full"
                onClick={() => setReceiptModal({ open: true, payment: pay })}
              >
                View / Print Receipt
              </Button>
            </div>
          )}
        />
      </section>

      <FeeReceiptModal
        isOpen={receiptModal.open}
        onClose={() => setReceiptModal({ open: false, payment: null })}
        payment={receiptModal.payment}
      />
    </div>
  )
}
