import { useState, useEffect, useCallback } from 'react'
import { lmsService } from '../../../services'
import {
  PageHeader, Card, Modal, StatusBadge, Button, Input, Select, Textarea,
  LoadingSkeleton, ErrorState, EmptyState, ConfirmDialog
} from '../../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, FileText, Calendar, Eye, Award, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState([])
  const [courses, setCourses] = useState([])
  const [courseModules, setCourseModules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [evaluating, setEvaluating] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [createModal, setCreateModal] = useState(false)
  const [submissionsModal, setSubmissionsModal] = useState({ open: false, data: null })
  const [evaluateModal, setEvaluateModal] = useState({ open: false, submission: null })
  const [confirmDelete, setConfirmDelete] = useState(null)

  const createForm = useForm({ defaultValues: { maxMarks: 50, module: '' } })
  const evaluateForm = useForm()
  const selectedCourseId = createForm.watch('course')

  useEffect(() => {
    if (!selectedCourseId) {
      setCourseModules([])
      return
    }
    lmsService
      .getCourseById(selectedCourseId)
      .then((res) => setCourseModules(res.data?.data?.modules || []))
      .catch(() => setCourseModules([]))
  }, [selectedCourseId])

  const loadData = useCallback(async () => {
    try {
      const [aRes, cRes] = await Promise.all([
        lmsService.getAllAssignments(),
        lmsService.getAllCourses(),
      ])
      setAssignments(aRes.data?.data || [])
      setCourses(cRes.data?.data?.courses || [])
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
      if (active) loadData()
    })
    return () => { active = false }
  }, [loadData])

  const onCreateSubmit = async (formData) => {
    setSubmitting(true)
    try {
      await lmsService.createAssignment({ ...formData, maxMarks: Number(formData.maxMarks || 50) })
      toast.success('Assignment created!')
      setCreateModal(false)
      createForm.reset({ maxMarks: 50 })
      setLoading(true)
      loadData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error creating assignment')
    } finally {
      setSubmitting(false)
    }
  }

  const openSubmissions = async (assignment) => {
    try {
      const res = await lmsService.getAssignmentById(assignment._id)
      setSubmissionsModal({ open: true, data: res.data?.data })
    } catch {
      toast.error('Failed to load submissions')
    }
  }

  const openEvaluate = (sub) => {
    evaluateForm.reset({
      marksObtained: sub.marksObtained ?? '',
      feedback: sub.feedback || '',
      status: sub.status || 'Evaluated',
    })
    setEvaluateModal({ open: true, submission: sub })
  }

  const onEvaluateSubmit = async (formData) => {
    setEvaluating(true)
    try {
      await lmsService.evaluateSubmission(evaluateModal.submission._id, {
        ...formData,
        marksObtained: Number(formData.marksObtained),
      })
      toast.success('Evaluation saved!')
      setEvaluateModal({ open: false, submission: null })
      if (submissionsModal.data?.assignment) {
        openSubmissions(submissionsModal.data.assignment)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save evaluation')
    } finally {
      setEvaluating(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await lmsService.deleteAssignment(confirmDelete)
      toast.success('Assignment deleted')
      setConfirmDelete(null)
      setLoading(true)
      loadData()
    } catch {
      toast.error('Failed to delete assignment')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Online Assignments"
        description="Create practice tasks, review student submissions, and grade marks with feedback."
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={() => setCreateModal(true)}>
            Create Assignment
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
            loadData()
          }}
        />
      ) : assignments.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No assignments created yet"
            description="Create a task for one of your online courses to start collecting student submissions."
            action="Create Assignment"
            onAction={() => setCreateModal(true)}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assignments.map((asg) => (
            <Card key={asg._id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold text-primary-700 bg-primary-50 px-2.5 py-0.5 rounded-full">
                    {asg.course?.title || 'Course Task'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(asg._id)}
                    aria-label={`Delete ${asg.title}`}
                    className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="font-bold text-gray-900 text-base">{asg.title}</h3>
                {asg.module?.title && (
                  <p className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded inline-block">
                    Module: {asg.module.title}
                  </p>
                )}
                <p className="text-xs text-gray-500 line-clamp-2">
                  {asg.instructions || 'No detailed instructions provided.'}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-gray-100 text-xs text-gray-500">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 font-medium text-amber-800">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Due {new Date(asg.deadline).toLocaleDateString('en-IN')}
                  </span>
                  <span className="font-semibold text-gray-800 tabular-nums">Max: {asg.maxMarks} marks</span>
                </div>
                <Button variant="secondary" size="sm" leftIcon={Eye} className="w-full" onClick={() => openSubmissions(asg)}>
                  View Submissions
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={createModal} onClose={() => setCreateModal(false)} title="Create Course Assignment" size="md">
        <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
          <Select
            label="Select Course"
            required
            error={createForm.formState.errors.course?.message}
            {...createForm.register('course', { required: 'Course is required' })}
          >
            <option value="">Select Course</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>{c.title}</option>
            ))}
          </Select>
          {courseModules.length > 0 && (
            <Select label="Module / Topic (Optional)" {...createForm.register('module')}>
              <option value="">General Course Assignment</option>
              {courseModules.map((m) => (
                <option key={m._id} value={m._id}>{m.title}</option>
              ))}
            </Select>
          )}
          <Input
            label="Assignment Title"
            required
            placeholder="e.g. Build Todo List in React"
            error={createForm.formState.errors.title?.message}
            {...createForm.register('title', { required: 'Title is required' })}
          />
          <Textarea
            label="Instructions"
            placeholder="Requirements, rubric and guidelines..."
            {...createForm.register('instructions')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Maximum Marks"
              type="number"
              min="1"
              {...createForm.register('maxMarks')}
            />
            <Input
              label="Deadline Date"
              type="date"
              required
              error={createForm.formState.errors.deadline?.message}
              {...createForm.register('deadline', { required: 'Deadline is required' })}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setCreateModal(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              Create Assignment
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={submissionsModal.open}
        onClose={() => setSubmissionsModal({ open: false, data: null })}
        title={`Submissions: ${submissionsModal.data?.assignment?.title || ''}`}
        size="lg"
      >
        <div className="space-y-4">
          {submissionsModal.data?.submissions?.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No submissions yet"
              description="Student submissions will appear here once uploaded."
              compact
            />
          ) : (
            <div className="divide-y divide-gray-100 max-h-[60vh] overflow-y-auto">
              {submissionsModal.data?.submissions?.map((sub) => (
                <div key={sub._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-gray-900 text-sm">{sub.student?.name}</h4>
                    <p className="text-xs text-gray-500 font-mono">
                      {sub.student?.studentId} • {new Date(sub.submittedAt).toLocaleDateString('en-IN')}
                    </p>
                    {sub.submissionText && (
                      <p className="text-xs text-gray-600 mt-1 italic line-clamp-2">&ldquo;{sub.submissionText}&rdquo;</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    <StatusBadge
                      status={sub.status === 'Evaluated' ? 'graded' : 'submitted'}
                      label={
                        sub.status === 'Evaluated' && sub.marksObtained !== null
                          ? `Graded (${sub.marksObtained})`
                          : sub.status
                      }
                    />
                    <Button variant="secondary" size="xs" leftIcon={Award} onClick={() => openEvaluate(sub)}>
                      Grade
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={evaluateModal.open}
        onClose={() => setEvaluateModal({ open: false, submission: null })}
        title="Grade Assignment Submission"
      >
        <form onSubmit={evaluateForm.handleSubmit(onEvaluateSubmit)} className="space-y-4">
          <Input
            label="Marks Obtained"
            type="number"
            min="0"
            required
            placeholder="e.g. 45"
            error={evaluateForm.formState.errors.marksObtained?.message}
            {...evaluateForm.register('marksObtained', { required: 'Marks are required' })}
          />
          <Textarea
            label="Teacher Feedback"
            placeholder="Great work, clean structure..."
            {...evaluateForm.register('feedback')}
          />
          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setEvaluateModal({ open: false, submission: null })}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={evaluating} className="flex-1">
              Save Grade
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Assignment"
        message="Delete this assignment and all student submissions?"
        confirmLabel="Delete"
      />
    </div>
  )
}
