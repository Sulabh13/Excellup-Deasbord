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

export default function TeacherAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [modal, setModal] = useState({ type: null, data: null })
  const [confirmDelete, setConfirmDelete] = useState(null)

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  const fetchAnn = useCallback(async () => {
    try {
      const r = await announcementService.getAll()
      setAnnouncements(r.data?.data || [])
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
    reset({ title: '', content: '', priority: 'medium', targetRole: 'student' })
    setModal({ type: 'add', data: null })
  }

  const openEdit = (a) => {
    reset({
      title: a.title || '',
      content: a.content || '',
      priority: a.priority || 'medium',
      targetRole: a.targetRole || 'student',
    })
    setModal({ type: 'edit', data: a })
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

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Announcements"
        description="Share class schedules, exam reminders, and batch notices with your students."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'Announcements' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={openAdd}>
            New Announcement
          </Button>
        }
      />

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
      ) : announcements.length === 0 ? (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Post a notice for your students to keep them informed."
            action="New Announcement"
            onAction={openAdd}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <Card key={a._id} className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={`badge ${priorityColors[a.priority] || 'badge-blue'} capitalize`}>{a.priority}</span>
                  <span className="badge badge-purple capitalize">{a.targetRole}</span>
                </div>
                <h3 className="font-semibold text-gray-900">{a.title}</h3>
                <p className="text-gray-600 text-sm mt-1 whitespace-pre-line">{a.content}</p>
                <p className="text-xs text-gray-400 mt-2">{new Date(a.createdAt).toLocaleDateString('en-IN')}</p>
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
            error={errors.title?.message}
            {...register('title', { required: 'Title is required' })}
          />
          <Textarea
            label="Content"
            required
            rows={4}
            error={errors.content?.message}
            {...register('content', { required: 'Content is required' })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Audience" {...register('targetRole')}>
              <option value="student">Students</option>
              <option value="all">All</option>
            </Select>
            <Select label="Priority" {...register('priority')}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={closeModal} className="flex-1">Cancel</Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">Save</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Announcement"
        message="Delete this announcement?"
        confirmLabel="Delete"
      />
    </div>
  )
}
