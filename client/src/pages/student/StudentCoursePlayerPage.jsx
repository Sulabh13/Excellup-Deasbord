import { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { lmsService } from '../../services'
import {
  Button, Card, Tabs, ErrorState, EmptyState
} from '../../components/ui'
import {
  ArrowLeft, CheckCircle2, PlayCircle, Clock, ChevronRight,
  ChevronLeft, Award, FileText, Calendar, ChevronDown, ChevronUp,
  Maximize2, Minimize2
} from 'lucide-react'
import toast from 'react-hot-toast'

const getEmbedUrl = (url) => {
  if (!url) return ''
  if (url.includes('youtube.com/embed/')) return url
  const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
  const match = url.match(regExp)
  return match && match[2].length === 11
    ? `https://www.youtube.com/embed/${match[2]}?autoplay=0&rel=0`
    : url
}

export default function StudentCoursePlayerPage() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [activeLecture, setActiveLecture] = useState(null)
  const [completedIds, setCompletedIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toggling, setToggling] = useState(false)
  const [sideTab, setSideTab] = useState('curriculum')
  const [theaterMode, setTheaterMode] = useState(false)
  const [collapsedModules, setCollapsedModules] = useState({})

  const loadCourse = useCallback(async () => {
    try {
      const res = await lmsService.getCourseById(id)
      const payload = res.data?.data
      setData(payload)
      const compSet = new Set(payload.completedLectureIds || [])
      setCompletedIds(compSet)

      if (payload.lectures?.length > 0) {
        const firstIncomplete = payload.lectures.find((l) => !compSet.has(l._id))
        setActiveLecture(firstIncomplete || payload.lectures[0])
      }
      setError('')
    } catch {
      setError('Failed to load this course. Please retry or return to My Learning.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadCourse()
    })
    return () => { active = false }
  }, [loadCourse])

  const handleMarkComplete = async (lectureId) => {
    if (toggling) return
    const isAlready = completedIds.has(lectureId)
    const nextState = !isAlready
    setToggling(true)

    // Optimistic update
    const prevSet = new Set(completedIds)
    const nextSet = new Set(completedIds)
    if (nextState) nextSet.add(lectureId)
    else nextSet.delete(lectureId)
    setCompletedIds(nextSet)

    try {
      await lmsService.updateProgress(lectureId, {
        isCompleted: nextState,
        lastWatchedTime: 0,
      })
      toast.success(nextState ? 'Lesson marked as completed!' : 'Marked as incomplete')
    } catch {
      setCompletedIds(prevSet)
      toast.error('Failed to update progress')
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 aspect-video bg-gray-200 rounded-2xl" />
          <div className="h-96 bg-gray-200 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link to="/student/learning" className="text-gray-600 hover:text-gray-900 inline-flex items-center gap-1.5 text-xs font-semibold">
          <ArrowLeft className="w-4 h-4" /> Back to My Learning
        </Link>
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadCourse()
          }}
        />
      </div>
    )
  }

  const { course, modules = [], lectures = [], assignments = [] } = data || {}
  const totalLectures = lectures.length
  const completedCount = completedIds.size
  const progressPercent = totalLectures > 0 ? Math.round((completedCount / totalLectures) * 100) : 0

  const currentIndex = lectures.findIndex((l) => l._id === activeLecture?._id)
  const prevLecture = currentIndex > 0 ? lectures[currentIndex - 1] : null
  const nextLecture = currentIndex < lectures.length - 1 ? lectures[currentIndex + 1] : null

  const moduleLecturesMap = {}
  modules.forEach((m) => {
    moduleLecturesMap[m._id] = lectures.filter((l) => (l.module?._id || l.module) === m._id)
  })
  const unassignedLectures = lectures.filter((l) => !l.module)

  const toggleModule = (modId) => {
    setCollapsedModules((prev) => ({ ...prev, [modId]: !prev[modId] }))
  }

  const renderLectureItem = (lec, idxLabel) => {
    const isActive = activeLecture?._id === lec._id
    const isCompleted = completedIds.has(lec._id)
    return (
      <button
        key={lec._id}
        type="button"
        onClick={() => setActiveLecture(lec)}
        aria-current={isActive ? 'true' : undefined}
        className={`w-full text-left p-3 rounded-xl transition-colors flex items-start gap-3 ${
          isActive
            ? 'bg-primary-50 border border-primary-200'
            : 'hover:bg-gray-50 border border-transparent'
        }`}
      >
        <div className="mt-0.5 flex-shrink-0">
          {isCompleted ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          ) : (
            <PlayCircle
              className={`w-4 h-4 ${isActive ? 'text-primary-600' : 'text-gray-400'}`}
              aria-hidden="true"
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p
            className={`text-xs leading-snug line-clamp-2 ${
              isActive ? 'text-primary-900 font-bold' : 'text-gray-800 font-medium'
            }`}
          >
            {idxLabel}. {lec.title}
          </p>
          <span className="text-[11px] text-gray-500 mt-1 block">{lec.duration}</span>
        </div>
      </button>
    )
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Focused Learning Header Bar */}
      <div className="bg-white rounded-xl border border-gray-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/student/learning"
            className="text-gray-600 hover:text-gray-900 inline-flex items-center gap-1.5 text-xs font-semibold flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" /> Courses
          </Link>
          <span className="text-gray-300 hidden sm:inline">/</span>
          <p className="text-sm font-semibold text-gray-900 truncate hidden sm:block">{course?.title}</p>
        </div>

        <div className="flex items-center gap-3 text-xs ml-auto">
          {progressPercent === 100 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
              <Award className="w-3.5 h-3.5" aria-hidden="true" /> Completed
            </span>
          )}
          <span className="text-gray-600 tabular-nums">
            <strong>{completedCount}/{totalLectures}</strong> ({progressPercent}%)
          </span>
          <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden hidden sm:block">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <Button
            variant="ghost"
            size="xs"
            leftIcon={theaterMode ? Minimize2 : Maximize2}
            onClick={() => setTheaterMode((v) => !v)}
            className="hidden lg:inline-flex"
          >
            {theaterMode ? 'Show Sidebar' : 'Focus Mode'}
          </Button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className={`grid grid-cols-1 gap-6 ${theaterMode ? 'lg:grid-cols-1' : 'lg:grid-cols-3'}`}>
        {/* Video & Lesson Controls */}
        <div className={`${theaterMode ? '' : 'lg:col-span-2'} space-y-4`}>
          <div className="overflow-hidden bg-slate-950 rounded-2xl aspect-video relative flex items-center justify-center shadow-card">
            {activeLecture?.videoUrl ? (
              activeLecture.videoType === 'youtube' || activeLecture.videoUrl.includes('youtu') ? (
                <iframe
                  src={getEmbedUrl(activeLecture.videoUrl)}
                  title={activeLecture.title}
                  className="w-full h-full border-none"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={activeLecture.videoUrl}
                  controls
                  className="w-full h-full object-contain"
                  poster={activeLecture.thumbnail}
                />
              )
            ) : (
              <p className="text-gray-400 text-sm px-4 text-center">
                Select a lecture from the curriculum to start watching.
              </p>
            )}
          </div>

          {activeLecture && (
            <Card className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-primary-600 uppercase tracking-wider">
                    Lesson {currentIndex + 1} of {totalLectures}
                  </span>
                  <h1 className="text-lg sm:text-xl font-bold text-gray-900 mt-0.5">{activeLecture.title}</h1>
                  <p className="text-xs text-gray-500 mt-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" /> Duration: {activeLecture.duration}
                  </p>
                </div>

                <Button
                  variant={completedIds.has(activeLecture._id) ? 'success' : 'primary'}
                  size="sm"
                  leftIcon={CheckCircle2}
                  loading={toggling}
                  onClick={() => handleMarkComplete(activeLecture._id)}
                  className="self-start flex-shrink-0"
                >
                  {completedIds.has(activeLecture._id) ? 'Completed' : 'Mark Complete'}
                </Button>
              </div>

              {activeLecture.description && (
                <div className="bg-gray-50 rounded-xl p-4 text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {activeLecture.description}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={ChevronLeft}
                  disabled={!prevLecture}
                  onClick={() => setActiveLecture(prevLecture)}
                >
                  Previous Lesson
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  rightIcon={ChevronRight}
                  disabled={!nextLecture}
                  onClick={() => setActiveLecture(nextLecture)}
                >
                  Next Lesson
                </Button>
              </div>
            </Card>
          )}
        </div>

        {/* Curriculum & Assignments Panel */}
        <div className={theaterMode ? 'max-w-3xl' : ''}>
          <Card className="p-4 space-y-4">
            <Tabs
              activeTab={sideTab}
              onChange={setSideTab}
              tabs={[
                { id: 'curriculum', label: 'Curriculum', count: totalLectures },
                { id: 'assignments', label: 'Assignments', count: assignments.length },
              ]}
            />

            {sideTab === 'curriculum' ? (
              <div className="max-h-[600px] overflow-y-auto space-y-3 pr-1">
                {modules.map((mod) => {
                  const modLectures = moduleLecturesMap[mod._id] || []
                  if (modLectures.length === 0) return null
                  const doneInMod = modLectures.filter((l) => completedIds.has(l._id)).length
                  const isCollapsed = Boolean(collapsedModules[mod._id])

                  return (
                    <div key={mod._id} className="border border-gray-200/80 rounded-xl overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleModule(mod._id)}
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-gray-50 hover:bg-gray-100/80 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 truncate">{mod.title}</p>
                          <p className="text-[11px] text-gray-500 tabular-nums">
                            {doneInMod} / {modLectures.length} completed
                          </p>
                        </div>
                        {isCollapsed ? (
                          <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        ) : (
                          <ChevronUp className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        )}
                      </button>
                      {!isCollapsed && (
                        <div className="p-1.5 space-y-1 bg-white">
                          {modLectures.map((lec, i) => renderLectureItem(lec, i + 1))}
                        </div>
                      )}
                    </div>
                  )
                })}

                {unassignedLectures.length > 0 && (
                  <div className="space-y-1">
                    {modules.length > 0 && (
                      <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider px-2 pt-1">
                        General Lessons
                      </p>
                    )}
                    <div className="space-y-1">
                      {unassignedLectures.map((lec, i) => renderLectureItem(lec, i + 1))}
                    </div>
                  </div>
                )}

                {totalLectures === 0 && (
                  <EmptyState
                    icon={PlayCircle}
                    title="No lectures published yet"
                    description="Check back soon as your instructor adds video lessons."
                    compact
                  />
                )}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
                {assignments.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No assignments yet"
                    description="Course assignments will appear here once added."
                    compact
                  />
                ) : (
                  assignments.map((a) => (
                    <div key={a._id} className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
                      <div className="flex items-start gap-2.5">
                        <FileText className="w-4 h-4 text-primary-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-gray-900">{a.title}</p>
                          <p className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            Due {new Date(a.deadline).toLocaleDateString('en-IN')} • Max {a.maxMarks} marks
                          </p>
                        </div>
                      </div>
                      <Link
                        to="/student/assignments"
                        className="text-xs font-semibold text-primary-600 hover:underline inline-block"
                      >
                        Submit in Assignments →
                      </Link>
                    </div>
                  ))
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
