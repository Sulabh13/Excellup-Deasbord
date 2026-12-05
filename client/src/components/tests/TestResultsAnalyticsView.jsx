import { useState, useEffect, useCallback } from 'react'
import { reportService, testService, attemptService } from '../../services'
import {
  Card, StatsCard, DataTable, StatusBadge, Button, Modal, SearchInput, EmptyState
} from '../ui'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import {
  Award, TrendingUp, TrendingDown, CheckCircle2, XCircle,
  MinusCircle, Eye, Download, ToggleLeft, ToggleRight, ClipboardCheck
} from 'lucide-react'
import toast from 'react-hot-toast'
import CodeSnippetBlock from './CodeSnippetBlock'
import { resolveQuestionContent } from '../../utils/questionFormat'

export default function TestResultsAnalyticsView({
  initialTestId = '',
  showCsvExport = false,
  onExportCsv = null,
  exporting = false,
}) {
  const [tests, setTests] = useState([])
  const [testId, setTestId] = useState(initialTestId)
  const [attempts, setAttempts] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Question-by-question inspection modal state
  const [inspectModal, setInspectModal] = useState({ open: false, loading: false, attempt: null, questions: [] })

  useEffect(() => {
    setTestId(initialTestId || '')
  }, [initialTestId])

  const loadTests = useCallback(async () => {
    try {
      const r = await testService.getAll({})
      setTests(r.data?.data || [])
    } catch {
      // non-fatal
    }
  }, [])

  useEffect(() => {
    loadTests()
  }, [loadTests])

  const loadResults = useCallback(async () => {
    setLoading(true)
    try {
      const r = await reportService.getTestResults(testId ? { testId } : {})
      setAttempts(r.data?.data || [])
      setError('')
    } catch {
      setError('Failed to load test results. Please retry.')
    } finally {
      setLoading(false)
    }
  }, [testId])

  useEffect(() => {
    loadResults()
  }, [loadResults])

  const openInspect = async (attemptRow) => {
    setInspectModal({ open: true, loading: true, attempt: attemptRow, questions: [] })
    try {
      const r = await attemptService.getResult(attemptRow._id)
      const payload = r.data?.data || {}
      setInspectModal({
        open: true,
        loading: false,
        attempt: payload.attempt || attemptRow,
        questions: payload.questions || [],
      })
    } catch {
      toast.error('Failed to load question-level details')
      setInspectModal({ open: false, loading: false, attempt: null, questions: [] })
    }
  }

  const selectedTest = tests.find((t) => t._id === testId) || null

  const handleTogglePublish = async () => {
    if (!selectedTest) return
    try {
      await testService.publishResult(selectedTest._id)
      toast.success(
        selectedTest.isResultPublished ? 'Results hidden from students' : 'Results published to students!'
      )
      await Promise.all([loadTests(), loadResults()])
    } catch {
      toast.error('Failed to update result publication status')
    }
  }

  const filtered = attempts.filter((a) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      a.student?.name?.toLowerCase().includes(q) ||
      a.student?.studentId?.toLowerCase().includes(q) ||
      a.test?.title?.toLowerCase().includes(q)
    )
  })

  const avg = filtered.length > 0
    ? Math.round(filtered.reduce((s, a) => s + (a.percentage || 0), 0) / filtered.length)
    : 0
  const highest = filtered.length > 0 ? Math.max(...filtered.map((a) => a.percentage || 0)) : 0
  const passed = filtered.filter((a) => a.isPassed).length
  const passRate = filtered.length > 0 ? Math.round((passed / filtered.length) * 100) : 0

  const chartData = filtered.slice(0, 15).map((a) => ({
    name: a.student?.name?.split(' ')[0] || 'Student',
    score: Math.round(a.percentage || 0),
  }))

  const columns = [
    {
      key: 'student',
      label: 'Student',
      render: (a) => (
        <div>
          <p className="font-semibold text-gray-900">{a.student?.name || 'Student'}</p>
          <p className="text-xs font-mono text-gray-500">{a.student?.studentId || '—'}</p>
        </div>
      ),
    },
    {
      key: 'test',
      label: 'Test',
      headerClassName: 'hidden sm:table-cell',
      className: 'hidden sm:table-cell text-gray-700 font-medium',
      render: (a) => (
        <div>
          <p className="truncate max-w-[180px]">{a.test?.title || 'Test'}</p>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              a.test?.isResultPublished
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {a.test?.isResultPublished ? 'Published' : 'Hidden from Student'}
          </span>
        </div>
      ),
    },
    {
      key: 'marks',
      label: 'Marks',
      className: 'font-medium tabular-nums',
      render: (a) => `${a.obtainedMarks ?? 0} / ${a.totalMarks ?? 0}`,
    },
    {
      key: 'percentage',
      label: 'Percentage',
      className: 'font-bold text-gray-900 tabular-nums',
      render: (a) => `${(a.percentage ?? 0).toFixed(1)}%`,
    },
    {
      key: 'status',
      label: 'Result',
      render: (a) => (
        <StatusBadge status={a.isPassed ? 'paid' : 'overdue'} label={a.isPassed ? 'Pass' : 'Fail'} />
      ),
    },
    {
      key: 'submitTime',
      label: 'Submitted',
      headerClassName: 'hidden md:table-cell',
      className: 'hidden md:table-cell text-xs text-gray-500 tabular-nums',
      render: (a) => (a.submitTime ? new Date(a.submitTime).toLocaleString('en-IN') : '—'),
    },
    {
      key: 'inspect',
      label: 'Answers',
      align: 'right',
      render: (a) => (
        <Button
          variant="ghost"
          size="xs"
          leftIcon={Eye}
          onClick={(e) => {
            e.stopPropagation()
            openInspect(a)
          }}
        >
          Review
        </Button>
      ),
    },
  ]

  const inspAtt = inspectModal.attempt
  const inspCorrect = (inspAtt?.answers || []).filter((a) => a.isCorrect).length
  const inspWrong = (inspAtt?.answers || []).filter(
    (a) => !a.isCorrect && a.selectedOption !== undefined && a.selectedOption !== null
  ).length
  const inspUnanswered = Math.max(0, (inspectModal.questions?.length || 0) - inspCorrect - inspWrong)

  return (
    <div className="space-y-5">
      {/* Filter & Actions Bar */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="sm:w-72">
            <select
              aria-label="Filter by test"
              className="input-field w-full"
              value={testId}
              onChange={(e) => setTestId(e.target.value)}
            >
              <option value="">All MCQ Tests</option>
              {tests.map((t) => (
                <option key={t._id} value={t._id}>{t.title}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search student name, ID, or test..."
              ariaLabel="Search test attempts"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedTest && (
              <Button
                variant={selectedTest.isResultPublished ? 'secondary' : 'primary'}
                size="sm"
                leftIcon={selectedTest.isResultPublished ? ToggleRight : ToggleLeft}
                onClick={handleTogglePublish}
              >
                {selectedTest.isResultPublished ? 'Hide Result' : 'Publish Result'}
              </Button>
            )}
            {showCsvExport && onExportCsv && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={Download}
                loading={exporting}
                onClick={() => onExportCsv(testId)}
              >
                Export CSV
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* KPIs + Chart */}
      {filtered.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard title="Total Attempts" value={filtered.length} icon={ClipboardCheck} color="indigo" />
            <StatsCard title="Average Score" value={`${avg}%`} icon={Award} color="blue" />
            <StatsCard title="Highest Score" value={`${highest.toFixed(0)}%`} icon={TrendingUp} color="green" />
            <StatsCard title="Pass Rate" value={`${passRate}%`} icon={TrendingDown} color="purple" />
          </div>

          <Card title="Score Distribution" subtitle="Click any student row below to inspect right vs. wrong answers">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} domain={[0, 100]} unit="%" />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Bar dataKey="score" name="Score" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}

      {/* Student Attempts Table */}
      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={loadResults}
        onRowClick={openInspect}
        emptyState={{
          icon: Award,
          title: 'No submitted attempts found',
          description: 'Once students submit MCQ tests, their scores and question-level breakdowns will appear here.',
        }}
        mobileRender={(a) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 text-sm truncate">{a.student?.name}</p>
              <p className="text-xs text-gray-500 truncate">{a.test?.title}</p>
              <p className="text-xs text-gray-600 tabular-nums mt-0.5">
                {a.obtainedMarks ?? 0} / {a.totalMarks ?? 0} ({(a.percentage ?? 0).toFixed(1)}%)
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
              <StatusBadge status={a.isPassed ? 'paid' : 'overdue'} label={a.isPassed ? 'Pass' : 'Fail'} />
              <span className="text-xs font-semibold text-primary-600">Tap to review →</span>
            </div>
          </div>
        )}
      />

      {/* Question-by-Question Student Review Modal */}
      <Modal
        isOpen={inspectModal.open}
        onClose={() => setInspectModal({ open: false, loading: false, attempt: null, questions: [] })}
        title={`Answer Sheet — ${inspAtt?.student?.name || 'Student'}`}
        size="lg"
      >
        {inspectModal.loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : inspAtt ? (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            {/* Attempt Header Summary */}
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-gray-900">{inspAtt.test?.title || 'MCQ Test'}</p>
                <p className="text-xs text-gray-500 font-mono">
                  {inspAtt.student?.name} ({inspAtt.student?.studentId || '—'})
                </p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="font-bold text-primary-700 tabular-nums">
                  {inspAtt.obtainedMarks ?? 0} / {inspAtt.totalMarks ?? 0} ({(inspAtt.percentage ?? 0).toFixed(1)}%)
                </span>
                <StatusBadge
                  status={inspAtt.isPassed ? 'paid' : 'overdue'}
                  label={inspAtt.isPassed ? 'Pass' : 'Fail'}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5">
                <p className="text-base font-bold text-emerald-700">{inspCorrect}</p>
                <p className="text-emerald-700 font-medium">Correct</p>
              </div>
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5">
                <p className="text-base font-bold text-rose-700">{inspWrong}</p>
                <p className="text-rose-700 font-medium">Wrong</p>
              </div>
              <div className="rounded-lg bg-gray-100 border border-gray-200 p-2.5">
                <p className="text-base font-bold text-gray-700">{inspUnanswered}</p>
                <p className="text-gray-600 font-medium">Unanswered</p>
              </div>
            </div>

            {/* Questions List */}
            {inspectModal.questions.length === 0 ? (
              <EmptyState icon={Award} title="No questions found for this test" compact />
            ) : (
              <div className="space-y-3">
                {inspectModal.questions.map((q, idx) => {
                  const ans = (inspAtt.answers || []).find(
                    (a) => a.question?.toString() === q._id.toString()
                  )
                  const correctIdx = q.options.findIndex((o) => o.isCorrect)
                  const selectedIdx = ans?.selectedOption
                  const isUnanswered = selectedIdx === undefined || selectedIdx === null
                  const isRight = Boolean(ans?.isCorrect)
                  const { prompt, codeSnippet, codeLanguage } = resolveQuestionContent(q)

                  return (
                    <div
                      key={q._id}
                      className={`rounded-xl border border-gray-200 border-l-4 p-4 ${
                        isRight
                          ? 'border-l-emerald-500 bg-white'
                          : isUnanswered
                            ? 'border-l-gray-300 bg-gray-50/50'
                            : 'border-l-rose-500 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2.5">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 whitespace-pre-wrap">
                            <span className="text-primary-600 mr-1.5">Q{idx + 1}.</span>
                            {prompt}
                          </p>
                          {codeSnippet && (
                            <CodeSnippetBlock
                              code={codeSnippet}
                              language={codeLanguage}
                              compact
                              showCopy
                              className="mt-2"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="text-xs font-semibold text-gray-500 tabular-nums">
                            {ans?.marksAwarded ?? 0}/{q.marks || 1}m
                          </span>
                          {isRight ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : isUnanswered ? (
                            <MinusCircle className="w-4 h-4 text-gray-400" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600" />
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const isOptCorrect = optIdx === correctIdx
                          const isStudentPick = optIdx === selectedIdx
                          return (
                            <div
                              key={optIdx}
                              className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs ${
                                isOptCorrect
                                  ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200'
                                  : isStudentPick
                                    ? 'bg-rose-50 text-rose-800 font-semibold border border-rose-200'
                                    : 'bg-gray-50 text-gray-600'
                              }`}
                            >
                              <span>
                                <strong className="mr-1.5">{String.fromCharCode(65 + optIdx)}.</strong>
                                {opt.text}
                              </span>
                              <span className="flex-shrink-0">
                                {isOptCorrect && isStudentPick
                                  ? '✓ Correct (Selected)'
                                  : isOptCorrect
                                    ? '✓ Correct Answer'
                                    : isStudentPick
                                      ? '✗ Student Answer'
                                      : ''}
                              </span>
                            </div>
                          )
                        })}
                      </div>

                      {q.explanation && (
                        <p className="text-xs text-blue-700 bg-blue-50 rounded-lg px-3 py-1.5 mt-2 italic">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
