import Button from './Button'

const EmptyState = ({
  icon: Icon,
  title = 'No data found',
  description = 'There are no records to display.',
  action,
  onAction,
  secondaryAction,
  onSecondaryAction,
  compact = false,
}) => {
  return (
    <div className={`flex flex-col items-center justify-center px-4 text-center ${compact ? 'py-10' : 'py-16'}`}>
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
          <Icon className="w-7 h-7 text-gray-400" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-500 max-w-sm mb-6">{description}</p>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {action && onAction && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {action}
            </Button>
          )}
          {secondaryAction && onSecondaryAction && (
            <Button variant="secondary" size="sm" onClick={onSecondaryAction}>
              {secondaryAction}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export default EmptyState
