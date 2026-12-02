import { useState, useEffect, useCallback } from 'react'
import { announcementService } from '../../services'
import {
  PageHeader, Card, Modal, ConfirmDialog, Button, Input, Select, Textarea,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Pencil, Trash2, Megaphone } from 'lucide-react'
import toast from 'react-hot-toast'

const priorityColors = { high: 'badge-red', medium: 'badge-yellow', low: 'badge-blue' }
const roleColors = { all: 'badge-purple', student: 'badge-green', teacher: 'badge-blue' }

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [modal, setModal] = useState({ type: null, data: null })
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  const fetchAnn = useCallback(async () => {
    try {
      const r = await announcementService.getAll()
      setAnnouncements(r.data.data || [])
      setError('')
    } catch {
      setError('Failed to load announcements. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchAnn()
    })
    return () => { active = false }
  }, [fetchAnn])

  const openAdd = () => {
    reset({ targetRole: 'all', priority: 'medium', expiresAt: '' })
    setModal({ type: 'add', data: null })
  }

  const openEdit = (a) => {
    setModal({ type: 'edit', data: a })
    reset({
      title: a.title || '',
      content: a.content || '',
      targetRole: a.targetRole || 'all',
      priority: a.priority || 'medium',
      expiresAt: a.expiresAt ? a.expiresAt.slice(0, 10) : '',
    })
  }

  const closeModal = () => {
    setModal({ type: null, data: null })
    reset()
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      if (modal.type === 'add') {
        await announcementService.create(data)
        toast.success('Announcement posted!')
      } else {
        await announcementService.update(modal.data._id, data)
        toast.success('Announcement updated!')
      }
      closeModal()
      setLoading(true)
      fetchAnn()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving announcement')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await announcementService.delete(confirmDelete)
      toast.success('Announcement deleted')
      setConfirmDelete(null)
      setLoading(true)
      fetchAnn()
    } catch {
      toast.error('Failed to delete announcement')
    } finally {
      setDeleting(false)
    }
  }

  const filtered = announcements.filter((a) => !roleFilter || a.targetRole === roleFilter)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Announcements"
        description="Broadcast important institute notices to all users, students, or teachers."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Announcements' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={openAdd}>
            New Announcement
          </Button>
        }
      />

      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Filter by audience"
          className="input-field sm:w-52"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">All Audiences</option>
          <option value="all">Everyone (All)</option>
          <option value="student">Students Only</option>
          <option value="teacher">Teachers Only</option>
        </select>
        <span className="text-xs text-gray-500 font-medium tabular-nums">
          {filtered.length} announcement{filtered.length !== 1 ? 's' : ''}
        </span>
      </Card>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            fetchAnn()
          }}
        />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Post a notice for students or teachers to keep everyone informed."
            action="New Announcement"
            onAction={openAdd}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <Card key={a._id} className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className={`badge ${priorityColors[a.priority] || 'badge-blue'} capitalize`}>
                    {a.priority} priority
                  </span>
                  <span className={`badge ${roleColors[a.targetRole] || 'badge-purple'} capitalize`}>
                    Audience: {a.targetRole}
                  </span>
                  {a.expiresAt && (
                    <span className="text-[11px] text-gray-400">
                      Expires {new Date(a.expiresAt).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-gray-900">{a.title}</h3>
                <p className="text-gray-600 text-sm mt-1 whitespace-pre-line">{a.content}</p>
                <p className="text-xs text-gray-400 mt-2">
                  Posted by {a.createdBy?.name || 'Admin'} • {new Date(a.createdAt).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div className="flex gap-1 flex-shrink-0 self-end sm:self-start">
                <button
                  type="button"
                  onClick={() => openEdit(a)}
                  aria-label={`Edit ${a.title}`}
                  className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(a._id)}
                  aria-label={`Delete ${a.title}`}
                  className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modal.type === 'add' || modal.type === 'edit'}
        onClose={closeModal}
        title={modal.type === 'add' ? 'New Announcement' : 'Edit Announcement'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Title"
            required
            placeholder="Announcement title"
            error={errors.title?.message}
            {...register('title', { required: 'Title is required' })}
          />
          <Textarea
            label="Message"
            required
            rows={4}
            placeholder="Announcement content..."
            error={errors.content?.message}
            {...register('content', { required: 'Message is required' })}
          />
          <div className="grid sm:grid-cols-3 gap-4">
            <Select label="Audience" {...register('targetRole')}>
              <option value="all">All Users</option>
              <option value="student">Students</option>
              <option value="teacher">Teachers</option>
            </Select>
            <Select label="Priority" {...register('priority')}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
            <Input label="Expires On" type="date" {...register('expiresAt')} />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={closeModal} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              {modal.type === 'add' ? 'Publish Notice' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Announcement"
        message="Are you sure you want to delete this announcement?"
        confirmLabel="Delete"
      />
    </div>
  )
}
