import { useState, useEffect, useCallback } from 'react'
import { materialService, batchService, subjectService } from '../../services'
import {
  PageHeader, Card, DataTable, Modal, ConfirmDialog,
  SearchInput, Button, Input, Select
} from '../../components/ui'
import { Plus, Trash2, Download, FileText, Video, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'

const fileIcon = (type) =>
  type === 'video' ? (
    <Video className="w-4 h-4 text-rose-500 flex-shrink-0" aria-hidden="true" />
  ) : (
    <FileText className="w-4 h-4 text-blue-600 flex-shrink-0" aria-hidden="true" />
  )

export default function MaterialsPage() {
  const [materials, setMaterials] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [batches, setBatches] = useState([])
  const [subjects, setSubjects] = useState([])
  const [filters, setFilters] = useState({ batchId: '', subjectId: '' })
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({
    title: '', description: '', batchId: '', subjectId: '',
    topic: '', chapter: '', tags: '', videoUrl: '', file: null,
  })

  const fetchMaterials = useCallback(async () => {
    try {
      const r = await materialService.getAll({ ...filters, search })
      const payload = r.data?.data
      const list = Array.isArray(payload) ? payload : payload?.materials || []
      setMaterials(list)
      setError('')
    } catch {
      setError('Failed to load study materials. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [filters, search])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchMaterials()
    })
    return () => { active = false }
  }, [fetchMaterials])

  useEffect(() => {
    batchService.getAll().then((r) => setBatches(r.data.data || [])).catch(() => {})
    subjectService.getAll().then((r) => setSubjects(r.data.data || [])).catch(() => {})
  }, [])

  const handleUpload = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => {
        if (v && k !== 'file') fd.append(k, v)
      })
      if (form.file) fd.append('file', form.file)
      await materialService.upload(fd)
      toast.success('Material uploaded!')
      setModal(false)
      setForm({
        title: '', description: '', batchId: '', subjectId: '',
        topic: '', chapter: '', tags: '', videoUrl: '', file: null,
      })
      setLoading(true)
      fetchMaterials()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await materialService.delete(confirmDelete)
      toast.success('Material deleted')
      setConfirmDelete(null)
      setLoading(true)
      fetchMaterials()
    } catch {
      toast.error('Failed to delete material')
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: 'title',
      label: 'Title & Topic',
      render: (m) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
            {fileIcon(m.fileType)}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-gray-900 truncate">{m.title}</p>
            <p className="text-xs text-gray-500 truncate">{m.topic || m.chapter || 'General resource'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      label: 'Subject',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell text-gray-600',
      render: (m) => m.subject?.name || '—',
    },
    {
      key: 'batch',
      label: 'Batch',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-gray-600',
      render: (m) => m.batch?.name || '—',
    },
    {
      key: 'uploadedBy',
      label: 'Uploaded By',
      headerClassName: 'hidden lg:table-cell',
      className: 'hidden lg:table-cell text-gray-600',
      render: (m) => m.uploadedBy?.name || '—',
    },
    {
      key: 'createdAt',
      label: 'Date',
      headerClassName: 'hidden lg:table-cell',
      className: 'hidden lg:table-cell text-xs text-gray-500 tabular-nums',
      render: (m) => new Date(m.createdAt).toLocaleDateString('en-IN'),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (m) => (
        <div className="inline-flex items-center justify-end gap-1">
          {(m.fileUrl || m.videoUrl) && (
            <a
              href={m.fileUrl || m.videoUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${m.title}`}
              title="Open resource"
              className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            >
              {m.fileUrl ? <Download className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
            </a>
          )}
          <button
            type="button"
            onClick={() => setConfirmDelete(m._id)}
            aria-label={`Delete ${m.title}`}
            title="Delete"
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
        title="Study Materials"
        description="Manage PDFs, presentations, documents, and reference video links shared with batches."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Study Materials' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={() => setModal(true)}>
            Upload Material
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={(val) => {
                setLoading(true)
                setSearch(val)
              }}
              placeholder="Search study materials..."
              ariaLabel="Search study materials"
            />
          </div>
          <select
            aria-label="Filter by batch"
            className="input-field sm:w-52"
            value={filters.batchId}
            onChange={(e) => {
              setLoading(true)
              setFilters((f) => ({ ...f, batchId: e.target.value }))
            }}
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by subject"
            className="input-field sm:w-52"
            value={filters.subjectId}
            onChange={(e) => {
              setLoading(true)
              setFilters((f) => ({ ...f, subjectId: e.target.value }))
            }}
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </select>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={materials}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          fetchMaterials()
        }}
        emptyState={{
          icon: FileText,
          title: 'No study materials found',
          description: 'Upload notes, slides, or video links for students in a batch.',
          action: 'Upload Material',
          onAction: () => setModal(true),
        }}
        mobileRender={(m) => (
          <div className="space-y-2.5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                {fileIcon(m.fileType)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-900 text-sm truncate">{m.title}</p>
                <p className="text-xs text-gray-500">
                  {m.subject?.name || '—'} • {m.batch?.name || '—'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
              <span>{new Date(m.createdAt).toLocaleDateString('en-IN')}</span>
              <div className="flex gap-1">
                {(m.fileUrl || m.videoUrl) && (
                  <a
                    href={m.fileUrl || m.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-md bg-primary-50 text-primary-700 font-semibold"
                  >
                    Open
                  </a>
                )}
                <Button variant="ghost" size="xs" className="text-rose-600" onClick={() => setConfirmDelete(m._id)}>
                  Delete
                </Button>
              </div>
            </div>
          </div>
        )}
      />

      <Modal isOpen={modal} onClose={() => setModal(false)} title="Upload Study Material" size="md">
        <form onSubmit={handleUpload} className="space-y-4">
          <Input
            label="Title"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Material title"
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <Select
              label="Batch"
              required
              value={form.batchId}
              onChange={(e) => setForm((f) => ({ ...f, batchId: e.target.value }))}
            >
              <option value="">Select batch</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </Select>
            <Select
              label="Subject"
              required
              value={form.subjectId}
              onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value }))}
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </Select>
            <Input
              label="Topic"
              value={form.topic}
              onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
              placeholder="Topic name"
            />
            <Input
              label="Chapter"
              value={form.chapter}
              onChange={(e) => setForm((f) => ({ ...f, chapter: e.target.value }))}
              placeholder="Chapter name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Attachment File</label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.png"
              onChange={(e) => setForm((f) => ({ ...f, file: e.target.files[0] || null }))}
              className="input-field py-1.5"
            />
          </div>
          <Input
            label="Video URL (optional)"
            type="url"
            value={form.videoUrl}
            onChange={(e) => setForm((f) => ({ ...f, videoUrl: e.target.value }))}
            placeholder="https://youtube.com/..."
          />
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModal(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              Upload Material
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Material"
        message="Delete this study material? Students will no longer be able to access it."
        confirmLabel="Delete"
      />
    </div>
  )
}
