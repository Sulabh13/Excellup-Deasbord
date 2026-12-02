/**
 * Surface container with optional header (title, subtitle, action) and consistent border/shadow tokens.
 */
export default function Card({
  title,
  subtitle,
  action,
  children,
  noPadding = false,
  className = '',
  onClick,
  ...props
}) {
  const interactive = typeof onClick === 'function'

  return (
    <div
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick(e)
              }
            }
          : undefined
      }
      className={`bg-white rounded-xl border border-gray-200/80 shadow-card ${
        interactive ? 'cursor-pointer hover:border-primary-300 hover:shadow-card-hover transition-all' : ''
      } ${noPadding ? 'overflow-hidden' : 'p-5 sm:p-6'} ${className}`}
      {...props}
    >
      {(title || subtitle || action) && (
        <div
          className={`flex flex-wrap items-start justify-between gap-3 ${
            noPadding ? 'px-5 py-4 border-b border-gray-100' : 'mb-4'
          }`}
        >
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold text-gray-900">{title}</h2>}
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="flex items-center gap-2 flex-shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  )
}
