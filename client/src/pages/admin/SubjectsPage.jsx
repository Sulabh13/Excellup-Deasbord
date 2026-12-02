import { useState, useEffect, useCallback } from 'react'
import { subjectService, courseService } from '../../services'
import {
  PageHeader, Card, DataTable, Modal, ConfirmDialog,
  SearchInput, StatusBadge, Button, Input, Select, Textarea
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Pencil, Trash2, BookMarked, Info } from 'lucide-react'
import toast from 'react-hot-toast'

const buildSubjectCode = (name) => {
  const clean = String(name || '').replace(/[^a-zA-Z0-9\s]/g, '').trim()
  if (!clean) return ''
  const prefix = clean.split(/\s+/)[0].slice(0, 5).toUpperCase()
  return `${prefix}-101`
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([])
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterCourse, setFilterCourse] = useState('')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ type: null, data: null })
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [codeEdited, setCodeEdited] = useState(false)

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm()
  const watchedName = watch('name')

  const fetchSubjects = useCallback(async () => {
    try {
      const r = await subjectService.getAll(filterCourse ? { course: filterCourse } : {})
      setSubjects(r.data.data || [])
      setError('')
    } catch {
      setError('Failed to load subjects. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [filterCourse])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchSubjects()
    })
    return () => { active = false }
  }, [fetchSubjects])

  useEffect(() => {
    courseService.getAll().then((r) => setCourses(r.data.data || [])).catch(() => {})
  }, [])

  useEffect(() => {
    if (modal.type === 'add' && !codeEdited && watchedName) {
      setValue('code', buildSubjectCode(watchedName))
    }
  }, [watchedName, modal.type, codeEdited, setValue])

  const openAdd = () => {
    reset({ courseId: filterCourse || '' })
    setCodeEdited(false)
    setModal({ type: 'add', data: null })
  }

  const openEdit = (s) => {
    setCodeEdited(true)
    setModal({ type: 'edit', data: s })
    reset({
      name: s.name || '',
      code: s.code || '',
      description: s.description || '',
      courseId: s.course?._id || '',
      isActive: s.isActive !== false,
    })
  }

  const closeModal = () => {
    setModal({ type: null, data: null })
    reset()
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const payload = { ...data, course: data.courseId || data.course }
      if (modal.type === 'add') {
        await subjectService.create(payload)
        toast.success('Subject created!')
      } else {
        await subjectService.update(modal.data._id, payload)
        toast.success('Subject updated!')
      }
      closeModal()
      setLoading(true)
      fetchSubjects()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving subject')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await subjectService.delete(confirmDelete)
      toast.success('Subject deleted')
      setConfirmDelete(null)
      setLoading(true)
      fetchSubjects()
    } catch {
      toast.error('Failed to delete subject')
    } finally {
      setDeleting(false)
    }
  }

  const filtered = subjects.filter(
    (s) =>
      !search ||
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.code?.toLowerCase().includes(search.toLowerCase())
  )

  const columns = [
    {
      key: 'name',
      label: 'Subject',
      render: (s) => (
        <div>
          <p className="font-medium text-gray-900">{s.name}</p>
          {s.description && <p className="text-xs text-gray-500 line-clamp-1">{s.description}</p>}
        </div>
      ),
    },
    {
      key: 'code',
      label: 'Code',
      className: 'font-mono text-xs text-gray-600',
    },
    {
      key: 'course',
      label: 'Parent Course',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell text-gray-600 font-medium',
      render: (s) => s.course?.name || '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (s) => <StatusBadge status={s.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => openEdit(s)}
            aria-label={`Edit ${s.name}`}
            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(s._id)}
            aria-label={`Delete ${s.name}`}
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
        title="Subjects & Curriculum Topics"
        description="Organize individual subjects taught inside each course for notes, batches, and MCQ tests."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Subjects' }]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={openAdd}>
            Add Subject
          </Button>
        }
      />

      <div className="bg-primary-50/70 border border-primary-100 rounded-xl p-4 flex items-start gap-3 text-xs text-primary-950">
        <Info className="w-4 h-4 text-primary-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-primary-900 leading-relaxed">
          <strong>Structure:</strong> A <strong>Course</strong> is the main program (e.g., <em>Full Stack MERN</em>), while <strong>Subjects</strong> are the modules/topics inside it (e.g., <em>React.js</em>, <em>Node.js</em>).
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="flex-1">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search subjects by name or code..."
                ariaLabel="Search subjects"
              />
            </div>
            <select
              aria-label="Filter by course"
              className="input-field sm:w-64"
              value={filterCourse}
              onChange={(e) => {
                setLoading(true)
                setFilterCourse(e.target.value)
              }}
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          <span className="text-xs text-gray-500 font-medium tabular-nums">
            {filtered.length} subject{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true)
          fetchSubjects()
        }}
        emptyState={{
          icon: BookMarked,
          title: 'No subjects found',
          description: filterCourse || search
            ? 'No subjects match the selected course or search.'
            : 'Map topics like Python, React, or DSA to your courses.',
          action: filterCourse || search ? 'Reset Filters' : 'Add Subject',
          onAction: filterCourse || search
            ? () => {
                setSearch('')
                setLoading(true)
                setFilterCourse('')
              }
            : openAdd,
        }}
        mobileRender={(s) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900">{s.name}</p>
                <p className="text-xs font-mono text-gray-500">{s.code} • {s.course?.name || 'No Course'}</p>
              </div>
              <StatusBadge status={s.isActive ? 'active' : 'inactive'} />
            </div>
            <div className="flex justify-end gap-1">
              <Button variant="ghost" size="xs" onClick={() => openEdit(s)}>Edit</Button>
              <Button variant="ghost" size="xs" className="text-rose-600" onClick={() => setConfirmDelete(s._id)}>Delete</Button>
            </div>
          </div>
        )}
      />

      <Modal
        isOpen={modal.type === 'add' || modal.type === 'edit'}
        onClose={closeModal}
        title={modal.type === 'add' ? 'Add Subject to Course' : 'Edit Subject'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Select
                label="Parent Course"
                required
                error={errors.courseId?.message}
                {...register('courseId', { required: 'Select a course' })}
              >
                <option value="">Select course...</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
                ))}
              </Select>
            </div>
            <Input
              label="Subject Name"
              required
              placeholder="e.g. React.js"
              error={errors.name?.message}
              {...register('name', { required: 'Subject name is required' })}
            />
            <Input
              label="Subject Code"
              required
              placeholder="e.g. REACT-101"
              className="font-mono"
              error={errors.code?.message}
              {...register('code', { required: 'Subject code is required' })}
              onChange={(e) => {
                setCodeEdited(true)
                setValue('code', e.target.value.toUpperCase())
              }}
            />
          </div>
          <Textarea label="Topics Covered (Optional)" rows={2} placeholder="Brief syllabus summary..." {...register('description')} />
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={closeModal} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              Save Subject
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete Subject"
        message="Are you sure you want to delete this subject?"
        confirmLabel="Delete"
      />
    </div>
  )
}
