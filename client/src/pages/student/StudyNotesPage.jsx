import { useState, useEffect, useCallback } from 'react'
import { materialService, subjectService } from '../../services'
import {
  PageHeader, Card, SearchInput, LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import { FileText, Video, Download, ExternalLink } from 'lucide-react'

export default function StudyNotesPage() {
  const [materials, setMaterials] = useState([])
  const [subjects, setSubjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [subjectId, setSubjectId] = useState('')

  const fetchMaterials = useCallback(async () => {
    try {
      const r = await materialService.getAll({ subjectId, search })
      const payload = r.data?.data
      const list = Array.isArray(payload) ? payload : payload?.materials || []
      setMaterials(list)
      setError('')
    } catch {
      setError('Failed to load study materials. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [subjectId, search])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchMaterials()
    })
    return () => { active = false }
  }, [fetchMaterials])

  useEffect(() => {
    subjectService.getAll().then((r) => setSubjects(r.data?.data || [])).catch(() => {})
  }, [])

  const fileTypeIcon = (m) =>
    m.videoUrl && !m.fileUrl ? (
      <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center flex-shrink-0">
        <Video className="w-5 h-5 text-rose-600" aria-hidden="true" />
      </div>
    ) : (
      <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
        <FileText className="w-5 h-5 text-blue-600" aria-hidden="true" />
      </div>
    )

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Study Materials"
        description="Download lecture PDFs, slides, reference documents, and recorded session links."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'Study Notes' }]}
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
              placeholder="Search by title, topic..."
              ariaLabel="Search study notes"
            />
          </div>
          <select
            aria-label="Filter by subject"
            className="input-field sm:w-56"
            value={subjectId}
            onChange={(e) => {
              setLoading(true)
              setSubjectId(e.target.value)
            }}
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={6} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            fetchMaterials()
          }}
        />
      ) : materials.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No study materials found"
            description="Notes and resources uploaded by your teachers will appear here."
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {materials.map((m) => (
            <Card key={m._id} className="flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-start gap-3 mb-3">
                  {fileTypeIcon(m)}
                  <div className="min-w-0">
                    <h3 className="font-semibold text-gray-900 text-sm line-clamp-1">{m.title}</h3>
                    <p className="text-xs text-gray-500">{m.subject?.name || 'General'}</p>
                  </div>
                </div>
                {m.topic && (
                  <p className="text-xs text-gray-600 mb-1">
                    <strong>Topic:</strong> {m.topic}
                    {m.chapter ? ` • ${m.chapter}` : ''}
                  </p>
                )}
                {m.description && (
                  <p className="text-xs text-gray-500 line-clamp-2 mb-3">{m.description}</p>
                )}
                {m.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {m.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-[11px]">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                <div className="flex gap-3">
                  {m.fileUrl && (
                    <a
                      href={m.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-primary-600 hover:text-primary-700 font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  )}
                  {m.videoUrl && (
                    <a
                      href={m.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-rose-600 hover:text-rose-700 font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Video
                    </a>
                  )}
                </div>
                <span className="text-gray-400 tabular-nums">
                  {new Date(m.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
