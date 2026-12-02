import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { batchService } from '../../services'
import {
  PageHeader, Card, Button, LoadingSkeleton, ErrorState, EmptyState
} from '../../components/ui'
import {
  Layers, CheckCircle2, PlayCircle, Lock, Sparkles,
  FileText, BookOpen, ArrowRight, Trophy, Clock
} from 'lucide-react'

const LEVEL_OFFSET_CLASSES = [
  'sm:self-start sm:ml-4',
  'sm:self-center',
  'sm:self-end sm:mr-4',
  'sm:self-center',
]

export default function StudentBatchPage() {
  const navigate = useNavigate()
  const [roadmap, setRoadmap] = useState(null)
  const [selectedModuleId, setSelectedModuleId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadRoadmap = useCallback(async () => {
    try {
      const r = await batchService.getMyRoadmap()
      const data = r.data?.data || {}
      setRoadmap(data)
      const mods = data.modules || []
      const defaultMod = mods.find((m) => m.status === 'current') || mods[0] || null
      setSelectedModuleId(defaultMod?._id || null)
      setError('')
    } catch {
      setError('Failed to load your batch learning roadmap. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadRoadmap()
    })
    return () => { active = false }
  }, [loadRoadmap])

  if (loading) return <LoadingSkeleton variant="page" />

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="My Batch Roadmap" description="Track your modules, topics, and topic-wise assignments" />
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            loadRoadmap()
          }}
        />
      </div>
    )
  }

  const batch = roadmap?.batch
  const modules = roadmap?.modules || []
  const subjects = roadmap?.subjects || []
  const generalTopics = roadmap?.generalTopics || []
  const generalAssignments = roadmap?.generalAssignments || []
  const summary = roadmap?.summary || {}
  const activeModule = modules.find((m) => m._id === selectedModuleId) || modules[0] || null

  if (!batch && modules.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="My Batch Roadmap" description="Your module progression and topic-wise assignments" />
        <Card>
          <EmptyState
            icon={Layers}
            title="No batch or curriculum assigned yet"
            description="Once you are assigned to a batch or course, your interactive learning roadmap will unlock here."
            action="Browse Learning Catalog"
            onAction={() => navigate('/student/learning')}
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="My Batch Roadmap"
        description="Complete modules step by step, master every topic, and submit module-wise assignments."
        breadcrumbs={[{ label: 'Student', to: '/student' }, { label: 'My Batch' }]}
      />

      {/* Batch & Mastery Overview Banner (no teacher, schedule, dates, or classmates shown) */}
      <Card className="bg-gradient-to-br from-slate-900 via-indigo-950 to-primary-950 text-white border-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-primary-200 text-xs font-semibold">
              <Layers className="w-3.5 h-3.5" />
              <span>{batch?.batchCode || 'Active Track'}</span>
              {batch?.course?.duration && <span>• {batch.course.duration}</span>}
            </div>
            <h2 className="text-2xl font-bold text-white">
              {batch?.name || roadmap?.courses?.[0]?.title || 'Course Curriculum'}
            </h2>
            {batch?.course?.name && (
              <p className="text-sm text-slate-300">
                Course: <strong className="text-white">{batch.course.name}</strong>
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 sm:min-w-[340px]">
            <div className="rounded-xl bg-white/10 backdrop-blur p-3 text-center">
              <p className="text-xl font-bold text-emerald-300 tabular-nums">
                {summary.completedModules || 0}/{summary.totalModules || 0}
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">Modules</p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur p-3 text-center">
              <p className="text-xl font-bold text-primary-200 tabular-nums">
                {summary.completedTopics || 0}/{summary.totalTopics || 0}
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">Topics</p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur p-3 text-center">
              <p className="text-xl font-bold text-amber-300 tabular-nums">
                {summary.submittedAssignments || 0}/{summary.totalAssignments || 0}
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">Assignments</p>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">Overall Learning Progress</span>
            <span className="font-bold text-white tabular-nums">{summary.overallPercent || 0}%</span>
          </div>
          <div className="w-full h-3 bg-white/15 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-primary-400 to-amber-300 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, summary.overallPercent || 0)}%` }}
            />
          </div>
        </div>
      </Card>

      {/* Interactive Winding Candy-Crush-Style Module Roadmap + Module Detail Inspector */}
      {modules.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Winding Saga Path */}
          <Card
            title="Learning Journey"
            subtitle="Click any module level to view its topics and assignments"
            className="lg:col-span-5 bg-gradient-to-b from-slate-50 via-purple-50/30 to-emerald-50/30"
          >
            <div className="flex flex-col items-center py-4 px-2 relative">
              {modules.map((mod, idx) => {
                const offsetCls = LEVEL_OFFSET_CLASSES[idx % LEVEL_OFFSET_CLASSES.length]
                const isSelected = activeModule?._id === mod._id
                const isDone = mod.status === 'completed'
                const isCurrent = mod.status === 'current'

                const nodeStyle = isDone
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-emerald-200 shadow-lg shadow-emerald-200/70'
                  : isCurrent
                    ? 'bg-gradient-to-br from-primary-600 to-indigo-600 text-white border-primary-200 shadow-lg shadow-primary-200/80 ring-4 ring-primary-200/70'
                    : 'bg-white text-slate-500 border-slate-300 hover:border-primary-300'

                return (
                  <div key={mod._id} className="w-full flex flex-col items-center">
                    {/* Connector trail between stepping stones */}
                    {idx > 0 && (
                      <div
                        className={`w-1 h-9 rounded-full my-1 ${
                          isDone || isCurrent
                            ? 'bg-gradient-to-b from-emerald-400 to-primary-500'
                            : 'border-l-2 border-dashed border-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedModuleId(mod._id)}
                      className={`group flex items-center gap-3.5 max-w-[260px] w-full text-left p-2.5 rounded-2xl transition-all ${offsetCls} ${
                        isSelected
                          ? 'bg-white shadow-md ring-2 ring-primary-500'
                          : 'hover:bg-white/80'
                      }`}
                    >
                      {/* Circular Candy-Crush Level Badge */}
                      <div
                        className={`w-14 h-14 rounded-full border-4 flex flex-col items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 ${nodeStyle}`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-6 h-6" />
                        ) : isCurrent ? (
                          <Sparkles className="w-5 h-5 animate-pulse" />
                        ) : (
                          <Lock className="w-4 h-4 opacity-70" />
                        )}
                        <span className="text-[10px] font-extrabold leading-none mt-0.5">
                          L{mod.level}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              isDone
                                ? 'bg-emerald-100 text-emerald-700'
                                : isCurrent
                                  ? 'bg-primary-100 text-primary-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isDone ? 'Completed' : isCurrent ? 'Current' : 'Up Next'}
                          </span>
                          <span className="text-[11px] font-bold text-gray-500 tabular-nums ml-auto">
                            {mod.progressPercent}%
                          </span>
                        </div>
                        <p className="font-bold text-sm text-gray-900 mt-1 line-clamp-1">
                          {mod.title}
                        </p>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {mod.completedTopics}/{mod.totalTopics} topics • {mod.totalAssignments} task{mod.totalAssignments === 1 ? '' : 's'}
                        </p>
                      </div>
                    </button>
                  </div>
                )
              })}

              {/* Finish Trophy Node */}
              <div className="w-1 h-8 border-l-2 border-dashed border-amber-300 my-1" aria-hidden="true" />
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>Batch Completion Milestone</span>
              </div>
            </div>
          </Card>

          {/* Right: Selected Module Topics & Topic-Wise Assignments */}
          <div className="lg:col-span-7 space-y-5">
            {activeModule && (
              <Card
                title={`Level ${activeModule.level}: ${activeModule.title}`}
                subtitle={activeModule.description || activeModule.courseTitle}
                action={
                  <Button
                    variant="primary"
                    size="xs"
                    rightIcon={ArrowRight}
                    onClick={() => navigate(`/student/learning/${activeModule.courseId}`)}
                  >
                    Open Player
                  </Button>
                }
              >
                {/* Module progress bar */}
                <div className="mb-5 space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-gray-600">
                    <span>Module Completion</span>
                    <span className="font-bold text-primary-700 tabular-nums">{activeModule.progressPercent}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        activeModule.status === 'completed' ? 'bg-emerald-500' : 'bg-primary-600'
                      }`}
                      style={{ width: `${activeModule.progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Topics List */}
                <div className="space-y-2.5 mb-6">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary-600" />
                    Topics in This Module ({activeModule.completedTopics}/{activeModule.totalTopics})
                  </h4>
                  {activeModule.topics.length === 0 ? (
                    <p className="text-xs text-gray-400 italic py-2">No topics published in this module yet.</p>
                  ) : (
                    <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
                      {activeModule.topics.map((topic, tIdx) => (
                        <div
                          key={topic._id}
                          onClick={() => navigate(`/student/learning/${topic.courseId}`)}
                          className="p-3 bg-white hover:bg-primary-50/40 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                                topic.completed
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-gray-100 text-gray-500'
                              }`}
                            >
                              {topic.completed ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <PlayCircle className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className={`text-sm font-medium truncate ${topic.completed ? 'text-gray-700' : 'text-gray-900'}`}>
                                {tIdx + 1}. {topic.title}
                              </p>
                              <p className="text-[11px] text-gray-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {topic.duration || '15 mins'}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full flex-shrink-0 ${
                              topic.completed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-primary-50 text-primary-700'
                            }`}
                          >
                            {topic.completed ? 'Done' : 'Study'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Module-wise Assignments */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    Module Assignments ({activeModule.completedAssignments}/{activeModule.totalAssignments})
                  </h4>
                  {activeModule.assignments.length === 0 ? (
                    <p className="text-xs text-gray-400 italic py-2">
                      No module-specific assignments added yet. Check course assignments below.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {activeModule.assignments.map((asg) => {
                        const sub = asg.mySubmission
                        return (
                          <div
                            key={asg._id}
                            className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-gray-900">{asg.title}</p>
                              <p className="text-xs text-gray-500 mt-0.5">
                                Due {new Date(asg.deadline).toLocaleDateString('en-IN')} • Max {asg.maxMarks} marks
                              </p>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                  sub?.status === 'Evaluated'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : sub
                                      ? 'bg-blue-100 text-blue-700'
                                      : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {sub?.status === 'Evaluated'
                                  ? `Graded: ${sub.marksObtained}/${asg.maxMarks}`
                                  : sub
                                    ? 'Submitted'
                                    : 'Pending'}
                              </span>
                              <Button
                                variant="secondary"
                                size="xs"
                                onClick={() => navigate('/student/assignments')}
                              >
                                {sub ? 'View' : 'Submit'}
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </Card>
            )}
          </div>
        </div>
      ) : (
        <Card title="Course Curriculum & Subjects" subtitle="Subjects included in your enrolled program">
          {subjects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {subjects.map((sub, i) => (
                <div key={sub._id} className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                    {i + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-gray-900 truncate">{sub.name}</p>
                    <p className="text-xs font-mono text-gray-500">{sub.code}</p>
                    {sub.description && (
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">{sub.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="Curriculum modules will appear here"
              description="Once online modules or subjects are linked to your batch, your step-by-step roadmap will unlock."
              action="Open Learning Library"
              onAction={() => navigate('/student/learning')}
            />
          )}
        </Card>
      )}

      {/* Course-wide / General Topics & Assignments (if any weren't linked to a module) */}
      {(generalAssignments.length > 0 || generalTopics.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {generalTopics.length > 0 && (
            <Card title="Additional Topics" subtitle="Standalone course lessons">
              <div className="divide-y divide-gray-100">
                {generalTopics.map((topic) => (
                  <div
                    key={topic._id}
                    onClick={() => navigate(`/student/learning/${topic.courseId}`)}
                    className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-gray-50 px-2 rounded-lg"
                  >
                    <span className="text-sm font-medium text-gray-800 truncate">{topic.title}</span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        topic.completed ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {topic.completed ? 'Done' : topic.duration || 'Lesson'}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {generalAssignments.length > 0 && (
            <Card
              title="Course Assignments"
              subtitle="General course tasks"
              action={
                <Button variant="ghost" size="xs" rightIcon={ArrowRight} onClick={() => navigate('/student/assignments')}>
                  All Tasks
                </Button>
              }
            >
              <div className="space-y-2.5">
                {generalAssignments.map((asg) => (
                  <div
                    key={asg._id}
                    className="p-3 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{asg.title}</p>
                      <p className="text-xs text-gray-500">
                        Due {new Date(asg.deadline).toLocaleDateString('en-IN')} • Max {asg.maxMarks} marks
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full flex-shrink-0 ${
                        asg.mySubmission ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {asg.mySubmission ? 'Submitted' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
