import { forwardRef, useId } from 'react'

/**
 * Accessible form field wrapper providing label, required indicator, hint, and error feedback.
 */
export function FormField({ label, required = false, hint, error, htmlFor, children, className = '' }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700">
          {label}
          {required && (
            <span className="text-rose-500 ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-gray-500">{hint}</p>
      )}
    </div>
  )
}

export const Input = forwardRef(function Input(
  { label, required, hint, error, leftIcon: LeftIcon, className = '', id, ...props },
  ref
) {
  const autoId = useId()
  const inputId = id || autoId

  return (
    <FormField label={label} required={required} hint={hint} error={error} htmlFor={inputId}>
      <div className="relative">
        {LeftIcon && (
          <LeftIcon
            className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          className={`input-field ${LeftIcon ? 'pl-9' : ''} ${
            error ? 'border-rose-400 focus:ring-rose-500 focus:border-rose-500' : ''
          } ${className}`}
          {...props}
        />
      </div>
    </FormField>
  )
})

export const Select = forwardRef(function Select(
  { label, required, hint, error, children, className = '', id, ...props },
  ref
) {
  const autoId = useId()
  const selectId = id || autoId

  return (
    <FormField label={label} required={required} hint={hint} error={error} htmlFor={selectId}>
      <select
        ref={ref}
        id={selectId}
        aria-invalid={Boolean(error) || undefined}
        className={`input-field ${
          error ? 'border-rose-400 focus:ring-rose-500 focus:border-rose-500' : ''
        } ${className}`}
        {...props}
      >
        {children}
      </select>
    </FormField>
  )
})

export const Textarea = forwardRef(function Textarea(
  { label, required, hint, error, rows = 3, className = '', id, ...props },
  ref
) {
  const autoId = useId()
  const areaId = id || autoId

  return (
    <FormField label={label} required={required} hint={hint} error={error} htmlFor={areaId}>
      <textarea
        ref={ref}
        id={areaId}
        rows={rows}
        aria-invalid={Boolean(error) || undefined}
        className={`input-field min-h-[84px] ${
          error ? 'border-rose-400 focus:ring-rose-500 focus:border-rose-500' : ''
        } ${className}`}
        {...props}
      />
    </FormField>
  )
})

export default FormField
