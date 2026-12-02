import { useState, useEffect, useCallback } from 'react'
import { lmsService } from '../../services'
import {
  PageHeader, Card, Modal, Tabs, StatusBadge, Button, Textarea,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { FileText, Calendar, Upload } from 'lucide-react'
import toast from 'react-hot-toast'

export default function StudentAssignmentsPage() {
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterTab, setFilterTab] = useState('all')
  const [submitting, setSubmitting] = useState(false)
  const [submitModal, setSubmitModal] = useState({ open: false, assignment: null })

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  const loadAssignments = useCallback(async () => {
    try {
      const res = await lmsService.getAllAssignments()
      setAssignments(res.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load assignments. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadAssignments()
    })
    return () => { active = false }
  }, [loadAssignments])

  const openSubmit = (asg) => {
    reset({ submissionText: asg.mySubmission?.submissionText || '' })
    setSubmitModal({ open: true, assignment: asg })
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      await lmsService.submitAssignment(submitModal.assignment._id, data)
      toast.success('Assignment submitted successfully!')
      setSubmitModal({ open: false, assignment: null })
      setLoading(true)
      loadAssignments()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  const pendingList = assignments.filter((a) => !a.mySubmission)
  const submittedList = assignments.filter((a) => a.mySubmission && a.mySubmission.status !== 'Evaluated')
  const gradedList = assignments.filter((a) => a.mySubmission?.status === 'Evaluated')

  const visibleList =
    filterTab === 'pending'
      ? pendingList
      : filterTab === 'submitted'
        ? submittedList
        : filterTab === 'graded'
          ? gradedList
          : assignments

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Assignments & Tasks"
        description="Submit your homework and coding assignments for teacher evaluation."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'Assignments' }]}
      />

      <Tabs
        activeTab={filterTab}
        onChange={setFilterTab}
        tabs={[
          { id: 'all', label: 'All', count: assignments.length },
          { id: 'pending', label: 'Pending', count: pendingList.length },
          { id: 'submitted', label: 'Submitted', count: submittedList.length },
          { id: 'graded', label: 'Graded', count: gradedList.length },
        ]}
      />

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadAssignments()
          }}
        />
      ) : visibleList.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No assignments in this category"
            description="You are caught up on coursework here."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleList.map((asg) => {
            const sub = asg.mySubmission
            const isSubmitted = Boolean(sub)
            const isEvaluated = sub?.status === 'Evaluated'

            return (
              <Card key={asg._id} className="flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-primary-700 bg-primary-50 px-2.5 py-0.5 rounded-full truncate">
                      {asg.course?.title || 'Assignment'}
                    </span>
                    <StatusBadge
                      status={isEvaluated ? 'graded' : isSubmitted ? 'submitted' : 'pending'}
                      label={isEvaluated ? 'Graded' : isSubmitted ? sub.status : 'Pending'}
                    />
                  </div>
                  <h3 className="font-bold text-gray-900 text-base">{asg.title}</h3>
                  <p className="text-xs text-gray-600 line-clamp-3 leading-relaxed">
                    {asg.instructions || 'No extra instructions provided.'}
                  </p>
                </div>

                {isEvaluated && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-bold text-emerald-900 tabular-nums">
                      <span>Score Awarded</span>
                      <span>{sub.marksObtained} / {asg.maxMarks}</span>
                    </div>
                    {sub.feedback && (
                      <p className="text-gray-700 italic">Feedback: &ldquo;{sub.feedback}&rdquo;</p>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-gray-100 space-y-3 text-xs">
                  <div className="flex items-center justify-between text-gray-500">
                    <span className="flex items-center gap-1 text-amber-800 font-medium">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      Due {new Date(asg.deadline).toLocaleDateString('en-IN')}
                    </span>
                    <span className="font-semibold text-gray-800 tabular-nums">Max: {asg.maxMarks}</span>
                  </div>

                  <Button
                    variant={isSubmitted ? 'secondary' : 'primary'}
                    size="sm"
                    leftIcon={Upload}
                    className="w-full"
                    onClick={() => openSubmit(asg)}
                  >
                    {isSubmitted ? 'Edit Submission' : 'Submit Assignment'}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={submitModal.open}
        onClose={() => setSubmitModal({ open: false, assignment: null })}
        title={`Submit: ${submitModal.assignment?.title || ''}`}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Textarea
            label="Your Solution / Answers / Code Links"
            required
            rows={5}
            placeholder="Paste your GitHub repository URL, Google Drive link, or written answer..."
            error={errors.submissionText?.message}
            {...register('submissionText', { required: 'Please provide your submission details or link' })}
          />
          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setSubmitModal({ open: false, assignment: null })}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              Submit Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
