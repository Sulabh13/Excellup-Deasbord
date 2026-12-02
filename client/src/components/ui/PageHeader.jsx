import Breadcrumbs from './Breadcrumbs'

/**
 * Standardized page header displaying breadcrumbs, page title, short description, and primary actions.
 */
export default function PageHeader({
  title,
  description,
  breadcrumbs = [],
  badge,
  actions,
  className = '',
}) {
  return (
    <header className={`space-y-2 ${className}`}>
      {breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight truncate">
              {title}
            </h1>
            {badge}
          </div>
          {description && <p className="text-sm text-gray-500 mt-1">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 flex-shrink-0">{actions}</div>}
      </div>
    </header>
  )
}
