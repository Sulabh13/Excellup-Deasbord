import { useId } from 'react'
import LoadingSkeleton from './LoadingSkeleton'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import Pagination from './Pagination'

/**
 * Reusable responsive data table with loading skeleton, error retry, empty state,
 * optional bulk selection, pagination, and optional mobile card rendering.
 */
export default function DataTable({
  columns = [],
  data = [],
  keyField = '_id',
  loading = false,
  error = '',
  onRetry,
  emptyState = {},
  onRowClick,
  mobileRender,
  pagination,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  skeletonRows = 5,
  className = '',
}) {
  const selectAllId = useId()

  if (loading) {
    return <LoadingSkeleton rows={skeletonRows} cols={Math.max(columns.length, 4)} />
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />
  }

  if (!data || data.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200/80 shadow-card">
        <EmptyState
          icon={emptyState.icon}
          title={emptyState.title || 'No records found'}
          description={emptyState.description || 'Try adjusting your search or filter criteria.'}
          action={emptyState.action}
          onAction={emptyState.onAction}
        />
      </div>
    )
  }

  const allSelected =
    selectable && data.length > 0 && data.every((row) => selectedIds.includes(row[keyField]))

  const handleToggleAll = () => {
    if (!onSelectionChange) return
    if (allSelected) {
      onSelectionChange([])
    } else {
      onSelectionChange(data.map((row) => row[keyField]))
    }
  }

  const handleToggleRow = (id) => {
    if (!onSelectionChange) return
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((item) => item !== id))
    } else {
      onSelectionChange([...selectedIds, id])
    }
  }

  const alignClass = (align) => {
    if (align === 'right') return 'text-right'
    if (align === 'center') return 'text-center'
    return 'text-left'
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Optional mobile card view for dense tables */}
      {mobileRender && (
        <div className="space-y-3 md:hidden">
          {data.map((row, idx) => (
            <div
              key={row[keyField] ?? idx}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`bg-white rounded-xl border border-gray-200/80 shadow-card p-4 ${
                onRowClick ? 'cursor-pointer hover:border-primary-300 transition-colors' : ''
              }`}
            >
              {mobileRender(row, idx)}
            </div>
          ))}
        </div>
      )}

      {/* Desktop / Tablet Table */}
      <div
        className={`bg-white rounded-xl border border-gray-200/80 shadow-card overflow-hidden ${
          mobileRender ? 'hidden md:block' : ''
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="bg-gray-50/90 border-b border-gray-200/80">
              <tr>
                {selectable && (
                  <th className="w-10 px-4 py-3 text-left">
                    <input
                      id={selectAllId}
                      type="checkbox"
                      checked={allSelected}
                      onChange={handleToggleAll}
                      aria-label="Select all rows"
                      className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                  </th>
                )}
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={`table-header ${alignClass(col.align)} ${col.headerClassName || ''}`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((row, rowIdx) => {
                const rowId = row[keyField] ?? rowIdx
                const isSelected = selectable && selectedIds.includes(rowId)

                return (
                  <tr
                    key={rowId}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors ${
                      isSelected ? 'bg-primary-50/40' : 'hover:bg-gray-50/70'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    {selectable && (
                      <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleRow(rowId)}
                          aria-label={`Select row ${rowIdx + 1}`}
                          className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`table-cell ${alignClass(col.align)} ${col.className || ''}`}
                      >
                        {col.render ? col.render(row, rowIdx) : (row[col.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          onPageChange={pagination.onPageChange}
        />
      )}
    </div>
  )
}
