import {
  CheckCircle2, Clock, AlertTriangle, XCircle, RotateCcw,
  CircleDot, MessageSquare, FileEdit, Sparkles
} from 'lucide-react'

const STATUS_MAP = {
  // Finance statuses (never color-only)
  paid: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  'partially paid': { label: 'Partially Paid', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: CircleDot },
  pending: { label: 'Pending', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock },
  overdue: { label: 'Overdue', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: AlertTriangle },
  refunded: { label: 'Refunded', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: RotateCcw },

  // Attendance statuses
  present: { label: 'Present', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  absent: { label: 'Absent', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle },
  late: { label: 'Late', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock },

  // General & Lifecycle statuses
  active: { label: 'Active', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  inactive: { label: 'Inactive', cls: 'bg-slate-100 text-slate-600 border-slate-200', icon: XCircle },
  published: { label: 'Published', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  draft: { label: 'Draft', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: FileEdit },
  scheduled: { label: 'Scheduled', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: Clock },
  completed: { label: 'Completed', cls: 'bg-primary-50 text-primary-700 border-primary-200', icon: CheckCircle2 },

  // Doubt & Assignment statuses
  open: { label: 'Open', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Sparkles },
  replied: { label: 'Replied', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: MessageSquare },
  resolved: { label: 'Resolved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  submitted: { label: 'Submitted', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: CheckCircle2 },
  graded: { label: 'Graded', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
}

/**
 * Semantic status pill pairing an icon and explicit label so status is never communicated by color alone.
 */
export default function StatusBadge({ status, label, className = '' }) {
  const key = String(status || '').trim().toLowerCase()
  const config = STATUS_MAP[key] || {
    label: label || status || 'Unknown',
    cls: 'bg-gray-100 text-gray-700 border-gray-200',
    icon: CircleDot,
  }
  const Icon = config.icon

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${config.cls} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
      <span>{label || config.label}</span>
    </span>
  )
}
