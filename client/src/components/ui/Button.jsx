import { Loader2 } from 'lucide-react'

const variantStyles = {
  primary: 'bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white shadow-sm border border-transparent',
  secondary: 'bg-white hover:bg-gray-50 active:bg-gray-100 text-gray-700 border border-gray-200 shadow-sm',
  outline: 'bg-transparent hover:bg-primary-50 text-primary-700 border border-primary-200',
  ghost: 'bg-transparent hover:bg-gray-100 text-gray-600 hover:text-gray-900 border border-transparent',
  danger: 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-sm border border-transparent',
  success: 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-sm border border-transparent',
}

const sizeStyles = {
  xs: 'min-h-[32px] px-2.5 py-1 text-xs rounded-md gap-1.5',
  sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'min-h-[40px] px-4 py-2 text-sm rounded-lg gap-2',
  lg: 'min-h-[44px] px-5 py-2.5 text-sm rounded-xl gap-2',
}

/**
 * Reusable action button with loading, disabled, icon, and size variants.
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${
        variantStyles[variant] || variantStyles.primary
      } ${sizeStyles[size] || sizeStyles.md} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" aria-hidden="true" />
      ) : (
        LeftIcon && <LeftIcon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
      )}
      {children}
      {!loading && RightIcon && <RightIcon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
    </button>
  )
}
