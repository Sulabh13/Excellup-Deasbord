import { TrendingUp, TrendingDown } from 'lucide-react'

const colorMap = {
  purple: {
    icon: 'bg-primary-50 text-primary-600',
    change: { positive: 'text-emerald-600', negative: 'text-rose-600' },
  },
  blue: {
    icon: 'bg-blue-50 text-blue-600',
    change: { positive: 'text-emerald-600', negative: 'text-rose-600' },
  },
  green: {
    icon: 'bg-emerald-50 text-emerald-600',
    change: { positive: 'text-emerald-600', negative: 'text-rose-600' },
  },
  orange: {
    icon: 'bg-amber-50 text-amber-600',
    change: { positive: 'text-emerald-600', negative: 'text-rose-600' },
  },
  red: {
    icon: 'bg-rose-50 text-rose-600',
    change: { positive: 'text-emerald-600', negative: 'text-rose-600' },
  },
  indigo: {
    icon: 'bg-indigo-50 text-indigo-600',
    change: { positive: 'text-emerald-600', negative: 'text-rose-600' },
  },
}

const StatsCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'purple',
  change,
  bgColor,
  onClick,
  className = '',
}) => {
  const colors = colorMap[color] || colorMap.purple
  const isPositive = typeof change === 'number' ? change >= 0 : true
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
      className={`rounded-xl p-5 border border-gray-200/80 shadow-card transition-all ${
        interactive
          ? 'cursor-pointer hover:border-primary-300 hover:shadow-card-hover'
          : 'hover:shadow-card-hover'
      } ${bgColor || 'bg-white'} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 truncate">
            {title}
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1.5 tabular-nums truncate">
            {value ?? '—'}
          </p>
          {subtitle && <p className="text-xs text-gray-500 mt-1 truncate">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${colors.icon}`}>
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
        )}
      </div>

      {change !== undefined && change !== null && (
        <div
          className={`flex items-center gap-1 text-xs font-medium mt-3 ${
            isPositive ? colors.change.positive : colors.change.negative
          }`}
        >
          {isPositive ? (
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {isPositive ? '+' : ''}
            {change}% from last month
          </span>
        </div>
      )}
    </div>
  )
}

export default StatsCard
