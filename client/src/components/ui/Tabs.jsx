/**
 * Accessible horizontal tab bar supporting underline and pill variants with optional item counts.
 */
export default function Tabs({
  tabs = [],
  activeTab,
  onChange,
  variant = 'underline',
  className = '',
}) {
  if (!tabs.length) return null

  return (
    <div
      role="tablist"
      className={`flex items-center overflow-x-auto ${
        variant === 'underline'
          ? 'border-b border-gray-200 gap-1'
          : 'bg-gray-100/80 p-1 rounded-xl gap-1 w-fit max-w-full'
      } ${className}`}
    >
      {tabs.map((tab) => {
        const key = tab.id ?? tab.value ?? tab.label
        const isActive = activeTab === key
        const Icon = tab.icon

        if (variant === 'pills') {
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-white text-gray-900 shadow-sm font-semibold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {Icon && <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                    isActive ? 'bg-primary-50 text-primary-700' : 'bg-gray-200/80 text-gray-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          )
        }

        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(key)}
            className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              isActive
                ? 'border-primary-600 text-primary-700 font-semibold'
                : 'border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300'
            }`}
          >
            {Icon && <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                  isActive ? 'bg-primary-50 text-primary-700' : 'bg-gray-100 text-gray-600'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
