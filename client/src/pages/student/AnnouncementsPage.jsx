import { useState, useEffect, useCallback } from 'react'
import { Bell, AlertTriangle, Info, CheckCircle2, Megaphone } from 'lucide-react'
import { announcementService } from '../../services'
import {
  PageHeader, Card, SearchInput, LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'

const priorityConfig = {
  high: { label: 'High', color: 'bg-rose-50 text-rose-700 border-rose-200', icon: AlertTriangle, border: 'border-l-rose-500' },
  medium: { label: 'Medium', color: 'bg-amber-50 text-amber-800 border-amber-200', icon: Info, border: 'border-l-amber-500' },
  low: { label: 'Low', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2, border: 'border-l-emerald-500' },
}

function AnnouncementCard({ announcement }) {
  const priority = priorityConfig[announcement.priority] || priorityConfig.low
  const Icon = priority.icon
  const date = new Date(announcement.createdAt)

  return (
    <Card className={`border-l-4 ${priority.border} p-5`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="p-2 bg-primary-50 rounded-lg flex-shrink-0">
            <Megaphone className="h-5 w-5 text-primary-600" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-1">
              {announcement.title}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap break-words">
              {announcement.content}
            </p>
            {announcement.batch && (
              <span className="inline-block mt-2 px-2.5 py-0.5 bg-primary-50 text-primary-700 text-xs rounded-full font-medium">
                {announcement.batch?.name || 'All Batches'}
              </span>
            )}
          </div>
        </div>
        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${priority.color}`}>
            <Icon className="h-3 w-3" aria-hidden="true" />
            {priority.label}
          </span>
          <span className="text-xs text-gray-400 whitespace-nowrap tabular-nums">
            {date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
          </span>
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
        <span>Posted by:</span>
        <span className="font-medium text-gray-700">
          {announcement.createdBy?.name || 'Admin'}
        </span>
      </div>
    </Card>
  )
}

export default function StudentAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('all')

  const fetchAnnouncements = useCallback(async () => {
    try {
      const res = await announcementService.getAll()
      const data = res.data?.data || res.data || []
      const sorted = [...(Array.isArray(data) ? data : [])].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      )
      setAnnouncements(sorted)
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
      if (active) fetchAnnouncements()
    })
    return () => { active = false }
  }, [fetchAnnouncements])

  const filtered = announcements.filter((a) => {
    const matchesSearch =
      a.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.content?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesPriority = priorityFilter === 'all' || a.priority === priorityFilter
    return matchesSearch && matchesPriority
  })

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      <PageHeader
        title="Announcements"
        description="Stay updated with the latest notices from your institute and teachers."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'Announcements' }]}
      />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search announcements..."
              ariaLabel="Search announcements"
            />
          </div>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="input-field sm:w-48"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            fetchAnnouncements()
          }}
        />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="No announcements found"
            description={
              searchTerm || priorityFilter !== 'all'
                ? 'Try adjusting your search or priority filter.'
                : 'Check back later for updates from your institute.'
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-gray-500 tabular-nums">
            Showing {filtered.length} of {announcements.length} announcement{announcements.length !== 1 ? 's' : ''}
          </p>
          {filtered.map((a) => (
            <AnnouncementCard key={a._id} announcement={a} />
          ))}
        </div>
      )}
    </div>
  )
}
