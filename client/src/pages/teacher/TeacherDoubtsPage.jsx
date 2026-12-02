import { useState, useEffect, useCallback } from 'react'
import { doubtService } from '../../services'
import {
  PageHeader, Card, Modal, Tabs, StatusBadge, Button, Textarea,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { MessageSquareMore, Send } from 'lucide-react'
import toast from 'react-hot-toast'

export default function TeacherDoubtsPage() {
  const [doubts, setDoubts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [replyModal, setReplyModal] = useState({ open: false, doubt: null })
  const [replyText, setReplyText] = useState('')
  const [sending, setSending] = useState(false)

  const loadDoubts = useCallback(async () => {
    try {
      const res = await doubtService.getAll(filterStatus ? { status: filterStatus } : {})
      setDoubts(res.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load student doubts. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [filterStatus])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadDoubts()
    })
    return () => { active = false }
  }, [loadDoubts])

  const openReply = (d) => {
    setReplyText(d.reply || '')
    setReplyModal({ open: true, doubt: d })
  }

  const handleSendReply = async (e) => {
    e.preventDefault()
    if (!replyText.trim()) return toast.error('Reply message is required')
    setSending(true)
    try {
      await doubtService.reply(replyModal.doubt._id, { reply: replyText })
      toast.success('Reply sent to student!')
      setReplyModal({ open: false, doubt: null })
      setLoading(true)
      loadDoubts()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reply')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Student Doubts & Queries"
        description="Respond to questions sent by classroom and online students."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'Student Doubts' }]}
      />

      <Tabs
        variant="pills"
        activeTab={filterStatus}
        onChange={(val) => {
          setLoading(true)
          setFilterStatus(val)
        }}
        tabs={[
          { id: '', label: 'All Queries' },
          { id: 'open', label: 'Open' },
          { id: 'replied', label: 'Replied' },
          { id: 'resolved', label: 'Resolved' },
        ]}
      />

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadDoubts()
          }}
        />
      ) : doubts.length === 0 ? (
        <Card>
          <EmptyState
            icon={MessageSquareMore}
            title="No student queries found"
            description="Questions submitted by your students will appear in this inbox."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {doubts.map((d) => (
            <Card key={d._id} className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-gray-900">{d.subject}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    From <strong>{d.student?.name}</strong> ({d.student?.studentId || d.student?.email}) •{' '}
                    {new Date(d.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <StatusBadge status={d.status} />
              </div>
              <p className="text-sm text-gray-700 bg-gray-50 rounded-xl p-3.5 border border-gray-100">{d.message}</p>
              {d.reply && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-emerald-900">Your Reply:</p>
                  <p className="text-gray-700 text-sm">{d.reply}</p>
                </div>
              )}
              <div className="flex justify-end">
                <Button variant="primary" size="xs" leftIcon={Send} onClick={() => openReply(d)}>
                  {d.reply ? 'Update Reply' : 'Reply to Student'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={replyModal.open}
        onClose={() => setReplyModal({ open: false, doubt: null })}
        title={`Reply to ${replyModal.doubt?.student?.name || 'Student'}`}
      >
        <form onSubmit={handleSendReply} className="space-y-4">
          <div className="bg-gray-50 rounded-xl p-3.5 text-xs text-gray-700 border border-gray-100">
            <p className="font-semibold text-gray-900 mb-1">{replyModal.doubt?.subject}</p>
            <p>{replyModal.doubt?.message}</p>
          </div>
          <Textarea
            label="Your Answer / Explanation"
            required
            rows={4}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write a clear, helpful explanation..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReplyModal({ open: false, doubt: null })}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" leftIcon={Send} loading={sending}>
              Send Reply
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
