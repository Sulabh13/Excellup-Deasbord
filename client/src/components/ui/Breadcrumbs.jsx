import { Link } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'

export default function Breadcrumbs({ items = [] }) {
  if (!items.length) return null

  return (
    <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-gray-500">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1
        return (
          <div key={`${item.label}-${idx}`} className="flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-gray-300" />}
            {item.to && !isLast ? (
              <Link to={item.to} className="hover:text-primary-600 font-medium flex items-center gap-1 transition-colors">
                {idx === 0 && <Home className="w-3.5 h-3.5" />}
                {item.label}
              </Link>
            ) : (
              <span className={`flex items-center gap-1 ${isLast ? 'text-gray-900 font-semibold' : ''}`}>
                {idx === 0 && <Home className="w-3.5 h-3.5" />}
                {item.label}
              </span>
            )}
          </div>
        )
      })}
    </nav>
  )
}
