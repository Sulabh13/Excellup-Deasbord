import { AlertCircle, RefreshCw } from 'lucide-react'
import Button from './Button'

/**
 * Reusable error state card/banner with retry affordance for failed API fetches.
 */
export default function ErrorState({
  title = 'Unable to load data',
  message = 'Something went wrong while fetching this section. Please try again.',
  onRetry,
  compact = false,
  className = '',
}) {
  if (compact) {
    return (
      <div
        role="alert"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-sm text-rose-800 ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" aria-hidden="true" />
          <span className="truncate">{message}</span>
        </div>
        {onRetry && (
          <Button variant="secondary" size="xs" leftIcon={RefreshCw} onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    )
  }

  return (
    <div
      role="alert"
      className={`bg-white rounded-xl border border-rose-200/80 p-8 text-center flex flex-col items-center justify-center ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
        <AlertCircle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-gray-900">{title}</h3>
      <p className="text-sm text-gray-500 max-w-md mt-1 mb-5">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  )
}
