import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { testService, batchService } from '../../services'
import {
  PageHeader, Card, DataTable, ConfirmDialog,
  StatusBadge, Button, SearchInput
} from '../../components/ui'
import { Plus, Trash2, Eye, ToggleLeft, ToggleRight, TestTube2, BarChart2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function TestsPage() {
  const navigate = useNavigate()
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterBatch, setFilterBatch] = useState('')
  const [search, setSearch] = useState('')
  const [batches, setBatches] = useState([])
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchTests = useCallback(async () => {
    try {
      const r = await testService.getAll({ batchId: filterBatch })
      setTests(r.data.data || [])
      setError('')
    } catch {
      setError('Failed to load MCQ tests. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [filterBatch])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchTests()
    })
    return () => { active = false }
  }, [fetchTests])

  useEffect(() => {
    batchService.getAll().then((r) => setBatches(r.data.data || [])).catch(() => {})
  }, [])

  const handlePublish = async (test) => {
    try {
      await testService.publishResult(test._id)
      toast.success(test.isResultPublished ? 'Results hidden from students' : 'Results published!')
      fetchTests()
    } catch {
      toast.error('Failed to update result visibility')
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

  const filtered = tests.filter(
    (t) =>
      !search ||
      t.title?.toLowerCase().includes(search.toLowerCase()) ||
      t.subject?.name?.toLowerCase().includes(search.toLowerCase())
  )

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
      key: 'totalMarks',
      label: 'Marks',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell font-medium text-gray-800 tabular-nums',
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
            onClick={() => navigate(`/admin/results?testId=${t._id}`)}
            aria-label={`View results for ${t.title}`}
            title="View Student Results"
            className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
          >
            <BarChart2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/admin/tests/${t._id}/questions`)}
            aria-label={`Manage questions for ${t.title}`}
            title="Manage Question Bank"
            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handlePublish(t)}
            aria-label={t.isResultPublished ? `Hide results for ${t.title}` : `Publish results for ${t.title}`}
            title={t.isResultPublished ? 'Hide Results' : 'Publish Results'}
            className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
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
        title="MCQ Tests"
        description="Schedule timed assessments, manage question banks, and control result publication."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'MCQ Tests' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={() => navigate('/admin/tests/create')}>
            Create Test
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search tests by title or subject..."
              ariaLabel="Search tests"
            />
          </div>
          <select
            aria-label="Filter by batch"
            className="input-field sm:w-60"
            value={filterBatch}
            onChange={(e) => {
              setLoading(true)
              setFilterBatch(e.target.value)
            }}
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          fetchTests()
        }}
        emptyState={{
          icon: TestTube2,
          title: 'No MCQ tests found',
          description: 'Create an online MCQ exam and add or import questions.',
          action: 'Create Test',
          onAction: () => navigate('/admin/tests/create'),
        }}
        mobileRender={(t) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900 text-sm">{t.title}</p>
                <p className="text-xs text-gray-500">
                  {t.subject?.name || 'General'} • {t.duration} min • {t.totalMarks} marks
                </p>
              </div>
              <StatusBadge status={t.status || 'draft'} />
            </div>
            <div className="flex items-center justify-between pt-1">
              <StatusBadge
                status={t.isResultPublished ? 'published' : 'draft'}
                label={t.isResultPublished ? 'Results Published' : 'Results Hidden'}
              />
              <div className="flex gap-1">
                <Button variant="secondary" size="xs" onClick={() => navigate(`/admin/tests/${t._id}/questions`)}>
                  Questions
                </Button>
                <Button variant="ghost" size="xs" className="text-rose-600" onClick={() => setConfirmDelete(t._id)}>
                  Delete
                </Button>
              </div>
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
        message="Delete this test and all its questions and student attempts?"
        confirmLabel="Delete Test"
      />
    </div>
  )
}
