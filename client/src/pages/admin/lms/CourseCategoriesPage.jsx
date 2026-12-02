import { useState, useEffect, useCallback } from 'react'
import { lmsService } from '../../../services'
import {
  PageHeader, Card, Modal, Button, Input, Textarea,
  LoadingSkeleton, ErrorState, EmptyState
} from '../../../components/ui'
import { useForm } from 'react-hook-form'
import { Plus, Layers } from 'lucide-react'
import toast from 'react-hot-toast'

export default function CourseCategoriesPage() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  const loadCategories = useCallback(async () => {
    try {
      const res = await lmsService.getCategories()
      setCategories(res.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load course categories. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadCategories()
    })
    return () => { active = false }
  }, [loadCategories])

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      await lmsService.createCategory(data)
      toast.success('Category created!')
      setModalOpen(false)
      reset()
      setLoading(true)
      loadCategories()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error creating category')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Course Categories"
        description="Organize online courses by subject domain (e.g., Web Dev, Python, Data Science)."
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'LMS', to: '/admin/lms' },
          { label: 'Categories' },
        ]}
        actions={
          <Button variant="primary" size="md" leftIcon={Plus} onClick={() => setModalOpen(true)}>
            Add Category
          </Button>
        }
      />

      {loading ? (
        <LoadingSkeleton variant="cards" rows={4} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadCategories()
          }}
        />
      ) : categories.length === 0 ? (
        <Card>
          <EmptyState
            icon={Layers}
            title="No categories yet"
            description="Add categories to group your online courses in the catalog."
            action="Add Category"
            onAction={() => setModalOpen(true)}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <Card key={cat._id} className="p-5 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center flex-shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-gray-900 text-sm truncate">{cat.name}</h3>
                <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                  {cat.description || 'No description'}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Course Category">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Category Name"
            required
            placeholder="e.g. Artificial Intelligence"
            error={errors.name?.message}
            {...register('name', { required: 'Category name is required' })}
          />
          <Textarea label="Description" placeholder="Category description..." {...register('description')} />
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} className="flex-1">
              Save Category
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
