import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { testService } from '../../services'
import {
  PageHeader, DataTable, ConfirmDialog, StatusBadge, Button
} from '../../components/ui'
import { Eye, Trash2, ToggleLeft, ToggleRight, ListChecks, Plus, TestTube2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ManageTestsPage() {
  const navigate = useNavigate()
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchTests = useCallback(async () => {
    try {
      const r = await testService.getAll({})
      setTests(r.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load tests. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchTests()
    })
    return () => { active = false }
  }, [fetchTests])

  const handlePublish = async (t) => {
    try {
      await testService.publishResult(t._id)
      toast.success(t.isResultPublished ? 'Results hidden' : 'Results published!')
      fetchTests()
    } catch {
      toast.error('Failed to update result publication')
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await testService.delete(confirmDelete)
      toast.success('Test deleted')
      setConfirmDelete(null)
      setLoading(true)
      fetchTests()
    } catch {
      toast.error('Failed to delete test')
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: 'title',
      label: 'Test',
      render: (t) => (
        <div>
          <p className="font-medium text-gray-900">{t.title}</p>
          <p className="text-xs text-gray-500">{t.subject?.name || 'General'}</p>
        </div>
      ),
    },
    {
      key: 'batch',
      label: 'Batch',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell text-gray-600',
      render: (t) => t.batch?.name || (t.batches?.length ? `${t.batches.length} batches` : '—'),
    },
    {
      key: 'duration',
      label: 'Duration',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-600 tabular-nums',
      render: (t) => `${t.duration} min`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (t) => <StatusBadge status={t.status || 'draft'} />,
    },
    {
      key: 'results',
      label: 'Results',
      headerClassName: 'hidden lg:table-cell',
      className: 'hidden lg:table-cell',
      render: (t) => (
        <StatusBadge
          status={t.isResultPublished ? 'published' : 'draft'}
          label={t.isResultPublished ? 'Published' : 'Hidden'}
        />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (t) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => navigate(`/teacher/tests/${t._id}/questions`)}
            aria-label={`Manage questions for ${t.title}`}
            title="Questions"
            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
          >
            <ListChecks className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/teacher/results?testId=${t._id}`)}
            aria-label={`View results for ${t.title}`}
            title="View Results"
            className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handlePublish(t)}
            aria-label={t.isResultPublished ? `Hide results for ${t.title}` : `Publish results for ${t.title}`}
            title="Toggle Results"
            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
          >
            {t.isResultPublished ? (
              <ToggleRight className="w-4 h-4 text-emerald-600" />
            ) : (
              <ToggleLeft className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(t._id)}
            aria-label={`Delete ${t.title}`}
            title="Delete Test"
            className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Manage Tests"
        description="Create MCQ tests, manage question banks, and publish student results."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'MCQ Tests' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={() => navigate('/teacher/tests/create')}>
            Create Test
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={tests}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          fetchTests()
        }}
        emptyState={{
          icon: TestTube2,
          title: 'No tests created yet',
          description: 'Create an MCQ assessment and import or add questions.',
          action: 'Create Test',
          onAction: () => navigate('/teacher/tests/create'),
        }}
        mobileRender={(t) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900 text-sm">{t.title}</p>
                <p className="text-xs text-gray-500">{t.subject?.name || 'General'} • {t.duration} min</p>
              </div>
              <StatusBadge status={t.status || 'draft'} />
            </div>
            <div className="flex justify-end gap-1.5">
              <Button variant="secondary" size="xs" onClick={() => navigate(`/teacher/tests/${t._id}/questions`)}>
                Questions
              </Button>
              <Button variant="secondary" size="xs" onClick={() => navigate(`/teacher/results?testId=${t._id}`)}>
                Results
              </Button>
            </div>
          </div>
        )}
      />

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Test"
        message="Delete this test and all its questions and attempts?"
        confirmLabel="Delete Test"
      />
    </div>
  )
}
