import { useState, useEffect, useCallback } from 'react'
import Modal from '../ui/Modal'
import { doubtService } from '../../services'
import { MessageSquarePlus, Send, CheckCircle2, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

export default function DoubtModal({ isOpen, onClose }) {
  const [tab, setTab] = useState('ask')
  const [teachers, setTeachers] = useState([])
  const [doubts, setDoubts] = useState([])
  const [teacherId, setTeacherId] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [tRes, dRes] = await Promise.all([doubtService.getTeachers(), doubtService.getAll()])
      const tList = tRes.data?.data || []
      setTeachers(tList)
      if (tList.length > 0 && !teacherId) setTeacherId(tList[0]._id)
      setDoubts(dRes.data?.data || [])
    } catch {}
  }, [teacherId])

  useEffect(() => {
    if (isOpen) loadData()
  }, [isOpen, loadData])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!teacherId || !subject.trim() || !message.trim()) {
      return toast.error('Select a teacher, topic, and write your doubt')
    }
    setSending(true)
    try {
      await doubtService.create({ teacherId, subject, message })
      toast.success('Doubt sent to teacher!')
      setSubject('')
      setMessage('')
      await loadData()
      setTab('history')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send doubt')
    } finally {
      setSending(false)
    }
  }

  const handleResolve = async (id) => {
    try {
      await doubtService.resolve(id)
      toast.success('Marked as resolved')
      loadData()
    } catch {
      toast.error('Failed')
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ask a Doubt / Message Teacher" size="lg">
      <div className="space-y-4">
        <div className="flex border-b border-gray-200">
          <button
            type="button"
            onClick={() => setTab('ask')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors ${tab === 'ask' ? 'border-primary-600 text-primary-700' : 'border-transparent text-gray-500'}`}
          >
            New Doubt / Query
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors ${tab === 'history' ? 'border-primary-600 text-primary-700' : 'border-transparent text-gray-500'}`}
          >
            My Doubts ({doubts.length})
          </button>
        </div>

        {tab === 'ask' ? (
          <form onSubmit={handleSend} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Teacher *</label>
              <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="input-field">
                <option value="">Choose teacher...</option>
                {teachers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} {t.isMyTeacher ? '★ (Your Teacher)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subject / Topic *</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="input-field"
                placeholder="e.g. React useEffect dependency loop"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Your Question / Doubt *</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                className="input-field"
                placeholder="Describe your doubt clearly..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={sending} className="btn-primary flex items-center gap-2">
                <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Send Query'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {doubts.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-xs">
                <MessageSquarePlus className="w-8 h-8 mx-auto mb-2 opacity-30" />
                You haven&apos;t asked any doubts yet.
              </div>
            ) : (
              doubts.map((d) => (
                <div key={d._id} className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-gray-900 text-sm">{d.subject}</p>
                      <p className="text-[11px] text-gray-500">To: {d.teacher?.name || 'Teacher'} • {new Date(d.createdAt).toLocaleDateString('en-IN')}</p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      d.status === 'resolved' ? 'bg-gray-200 text-gray-700' :
                      d.status === 'replied' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {d.status}
                    </span>
                  </div>
                  <p className="text-xs text-gray-700">{d.message}</p>
                  {d.reply ? (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs space-y-1">
                      <p className="font-bold text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Teacher Reply:
                      </p>
                      <p className="text-gray-700">{d.reply}</p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-600 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Awaiting teacher reply
                    </p>
                  )}
                  {d.status === 'replied' && (
                    <button onClick={() => handleResolve(d._id)} className="text-xs font-semibold text-primary-600 hover:underline">
                      Mark as Resolved
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
