/**
 * Reusable skeleton placeholders for tables, stat cards, and full-page layouts.
 */
const LoadingSkeleton = ({ variant = 'table', rows = 5, cols = 4 }) => {
  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse" aria-busy="true">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200/80 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3.5 bg-gray-200 rounded w-24" />
              <div className="w-10 h-10 bg-gray-100 rounded-xl" />
            </div>
            <div className="h-7 bg-gray-200 rounded w-20" />
            <div className="h-3 bg-gray-100 rounded w-32" />
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'page') {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="space-y-2">
          <div className="h-7 bg-gray-200 rounded w-56" />
          <div className="h-4 bg-gray-100 rounded w-80" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-gray-200/80 p-5" />
          ))}
        </div>
        <div className="h-64 bg-white rounded-xl border border-gray-200/80" />
      </div>
    )
  }

  return (
    <div className="animate-pulse" aria-busy="true">
      <div className="bg-white rounded-xl border border-gray-200/80 overflow-hidden">
        <div className="flex gap-4 px-6 py-4 bg-gray-50 border-b border-gray-100">
          {Array.from({ length: cols }).map((_, i) => (
            <div key={i} className="h-3.5 bg-gray-200 rounded flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="flex gap-4 px-6 py-4 border-b border-gray-50 last:border-b-0"
          >
            {Array.from({ length: cols }).map((_, colIdx) => (
              <div
                key={colIdx}
                className={`h-4 bg-gray-100 rounded flex-1 ${colIdx === 0 ? 'max-w-[120px]' : ''}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export default LoadingSkeleton
