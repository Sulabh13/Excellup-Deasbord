import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { attemptService } from '../../services'
import { useParams, useNavigate } from 'react-router-dom'
import { Flag, ChevronLeft, ChevronRight, Send, Lock, LayoutGrid, Clock } from 'lucide-react'
import CodeSnippetBlock from '../../components/tests/CodeSnippetBlock'
import { resolveQuestionContent } from '../../utils/questionFormat'
import toast from 'react-hot-toast'

export default function TestAttemptPage() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const [attempt, setAttempt] = useState(null)
  const [questions, setQuestions] = useState([])
  const [test, setTest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answers, setAnswers] = useState({})
  const [flagged, setFlagged] = useState({})
  const [timeLeft, setTimeLeft] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [busyAction, setBusyAction] = useState(null)
  const [showConfirm, setShowConfirm] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  const timerRef = useRef(null)
  const autoSaveRef = useRef(null)
  const answersRef = useRef(answers)
  const questionsRef = useRef(questions)
  const attemptRef = useRef(attempt)
  const submittingRef = useRef(false)
  const allowLeaveRef = useRef(false)
  const pendingExitRef = useRef(null)
  const navigateRef = useRef(navigate)
  const initialTimeRef = useRef(null)

  useEffect(() => {
    answersRef.current = answers
  }, [answers])

  useEffect(() => {
    questionsRef.current = questions
  }, [questions])

  useEffect(() => {
    attemptRef.current = attempt
  }, [attempt])

  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  useEffect(() => {
    const root = document.getElementById('root')
    const appNode = root?.firstElementChild
    if (!appNode) return undefined
    appNode.setAttribute('inert', '')
    appNode.setAttribute('aria-hidden', 'true')
    return () => {
      appNode.removeAttribute('inert')
      appNode.removeAttribute('aria-hidden')
    }
  }, [])

  const buildPayload = () =>
    questionsRef.current.map((q) => ({
      question: q._id,
      selectedOption: Object.prototype.hasOwnProperty.call(answersRef.current, q._id)
        ? answersRef.current[q._id]
        : null,
    }))

  const exitExam = useCallback((path) => {
    allowLeaveRef.current = true
    pendingExitRef.current = path
    clearInterval(timerRef.current)
    clearInterval(autoSaveRef.current)
    window.history.back()
    window.setTimeout(() => {
      if (!pendingExitRef.current) return
      const dest = pendingExitRef.current
      pendingExitRef.current = null
      navigateRef.current(dest, { replace: true })
    }, 400)
  }, [])

  const handleAutoSubmit = useCallback(async () => {
    const activeAttempt = attemptRef.current
    if (!activeAttempt || submittingRef.current || allowLeaveRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setBusyAction('submit')
    try {
      await attemptService.submit(activeAttempt._id, buildPayload())
      toast.success('Time up! Test auto-submitted.')
      exitExam(`/student/results/${activeAttempt._id}`)
    } catch {
      toast.error('Auto-submit failed. Stay on this page and submit again.')
      submittingRef.current = false
      setSubmitting(false)
      setBusyAction(null)
    }
  }, [exitExam])

  useEffect(() => {
    let cancelled = false
    attemptService
      .start(testId)
      .then((r) => {
        if (cancelled) return
        const { attempt: att, questions: qs, test: t } = r.data.data
        setAttempt(att)
        setQuestions(qs || [])
        setTest(t)

        const savedMap = {}
        att.answers?.forEach((a) => {
          if (a.selectedOption !== undefined && a.selectedOption !== null) {
            savedMap[a.question] = a.selectedOption
          }
        })
        setAnswers(savedMap)

        const durationDeadline = new Date(att.startTime).getTime() + (t.duration || 30) * 60000
        const deadline = t.endTime
          ? Math.min(durationDeadline, new Date(t.endTime).getTime())
          : durationDeadline
        const remaining = Math.max(0, Math.floor((deadline - Date.now()) / 1000))
        initialTimeRef.current = remaining
        setTimeLeft(remaining)
      })
      .catch((err) => {
        if (cancelled) return
        allowLeaveRef.current = true
        toast.error(err.response?.data?.message || 'Failed to start test')
        navigate('/student/tests', { replace: true })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [testId, navigate])

  useEffect(() => {
    if (!attempt) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [attempt])

  useEffect(() => {
    if (!attempt) return undefined
    const onBefore = (event) => {
      if (allowLeaveRef.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBefore)
    return () => window.removeEventListener('beforeunload', onBefore)
  }, [attempt])

  useEffect(() => {
    if (!attempt) return undefined
    const key = `exam-lock-${attempt._id}`
    if (window.history.state?.examLock !== key) {
      window.history.pushState({ examLock: key }, '')
    }

    const onPop = () => {
      if (allowLeaveRef.current) {
        const dest = pendingExitRef.current
        pendingExitRef.current = null
        if (dest) navigateRef.current(dest, { replace: true })
        return
      }
      if (window.history.state?.examLock !== key) {
        window.history.pushState({ examLock: key }, '')
      }
      setShowConfirm(false)
      setPaletteOpen(false)
      setLeaveOpen(true)
    }

    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [attempt])

  useEffect(() => {
    if (!attempt || timeLeft <= 0) return undefined
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current)
          handleAutoSubmit()
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
    // timeLeft is read once when the attempt opens so the interval is not reset every second.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, handleAutoSubmit])

  useEffect(() => {
    if (!attempt || loading || initialTimeRef.current !== 0) return undefined
    handleAutoSubmit()
  }, [attempt, loading, handleAutoSubmit])

  useEffect(() => {
    if (!attempt || loading) return undefined
    const timer = window.setTimeout(() => {
      if (allowLeaveRef.current || submittingRef.current) return
      attemptService.saveAnswers(attempt._id, buildPayload()).catch(() => {})
    }, 800)
    return () => window.clearTimeout(timer)
  }, [answers, attempt, loading])

  useEffect(() => {
    if (!attempt) return undefined
    autoSaveRef.current = setInterval(async () => {
      if (allowLeaveRef.current || submittingRef.current) return
      try {
        await attemptService.saveAnswers(attempt._id, buildPayload())
      } catch {
        // Next interval retries. A failed save must not kick the student out.
      }
    }, 30000)
    return () => clearInterval(autoSaveRef.current)
  }, [attempt])

  const handleSubmit = async () => {
    if (!attempt || submittingRef.current) return
    setShowConfirm(false)
    setLeaveOpen(false)
    submittingRef.current = true
    setSubmitting(true)
    setBusyAction('submit')
    clearInterval(timerRef.current)
    clearInterval(autoSaveRef.current)
    try {
      await attemptService.submit(attempt._id, buildPayload())
      toast.success('Test submitted successfully!')
      exitExam(`/student/results/${attempt._id}`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submit failed')
      submittingRef.current = false
      setSubmitting(false)
      setBusyAction(null)
    }
  }

  const handleQuit = async () => {
    if (!attempt || submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setBusyAction('quit')
    clearInterval(timerRef.current)
    clearInterval(autoSaveRef.current)
    try {
      await attemptService.saveAnswers(attempt._id, buildPayload())
      toast.success('Answers saved. You can resume until the timer ends.')
    } catch {
      toast.error('Could not save the latest answers. Earlier answers are still stored.')
    }
    exitExam('/student/tests')
  }

  const selectAnswer = (optIdx) => {
    const qId = questions[currentIdx]?._id
    if (!qId) return
    setAnswers((prev) => {
      if (prev[qId] === optIdx) {
        const next = { ...prev }
        delete next[qId]
        return next
      }
      return { ...prev, [qId]: optIdx }
    })
  }

  const toggleFlag = (qId) => setFlagged((prev) => ({ ...prev, [qId]: !prev[qId] }))

  const goToQuestion = (index) => {
    setCurrentIdx(index)
    setPaletteOpen(false)
  }

  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600)
    const m = Math.floor((secs % 3600) / 60)
    const s = secs % 60
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  const getQStatus = (q, idx) => {
    if (idx === currentIdx) return 'current'
    if (flagged[q._id]) return 'flagged'
    if (answers[q._id] !== undefined) return 'answered'
    return 'unanswered'
  }

  const qStatusColors = {
    current: 'bg-primary-600 text-white border-primary-600',
    answered: 'bg-emerald-500 text-white border-emerald-500',
    flagged: 'bg-orange-400 text-white border-orange-400',
    unanswered: 'bg-white text-gray-700 border-gray-200',
  }

  const currentQ = questions[currentIdx]
  const currentContent = resolveQuestionContent(currentQ)
  const answered = Object.keys(answers).filter((id) => answers[id] !== undefined && answers[id] !== null).length
  const flaggedCount = Object.values(flagged).filter(Boolean).length
  const isLowTime = timeLeft > 0 && timeLeft < 300
  const progress = questions.length > 0 ? (answered / questions.length) * 100 : 0

  const questionGrid = (
    <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2">
      {questions.map((q, i) => (
        <button
          key={q._id}
          type="button"
          onClick={() => goToQuestion(i)}
          className={`h-11 rounded-lg text-sm font-semibold border transition-colors ${qStatusColors[getQStatus(q, i)]}`}
          aria-label={`Question ${i + 1}, ${getQStatus(q, i)}`}
          aria-current={i === currentIdx ? 'true' : undefined}
        >
          {i + 1}
        </button>
      ))}
    </div>
  )

  const shell = (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#F4F6F8] h-[100dvh] overscroll-none">
      <header className="flex-shrink-0 bg-white border-b border-gray-200 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="px-3 sm:px-5 py-2.5 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-primary-700">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Exam locked
            </p>
            <h1 className="font-bold text-gray-900 text-sm sm:text-base truncate">{test?.title || 'Online test'}</h1>
            <p className="text-xs text-gray-500 truncate">
              {questions.length > 0
                ? `Question ${currentIdx + 1} of ${questions.length} · ${answered} answered`
                : test?.subject?.name || 'Preparing questions'}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-xl font-mono font-bold text-base tabular-nums ${
                isLowTime ? 'bg-rose-100 text-rose-700' : 'bg-primary-50 text-primary-700'
              }`}
              role="timer"
              aria-live="polite"
              aria-label={`Time remaining ${formatTime(timeLeft)}`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              {formatTime(timeLeft)}
            </div>
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              disabled={!attempt || submitting || questions.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Submit
            </button>
          </div>
        </div>
        <div className="h-1 bg-gray-100" aria-hidden="true">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-6 py-4">
          {loading ? (
            <div className="h-full min-h-[40vh] flex items-center justify-center text-center">
              <div>
                <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-gray-500 text-sm">Opening your exam…</p>
              </div>
            </div>
          ) : currentQ ? (
            <div className="max-w-3xl mx-auto">
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 sm:p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <span className="text-xs sm:text-sm font-semibold text-primary-700 bg-primary-50 px-3 py-1.5 rounded-full">
                    Question {currentIdx + 1}
                    <span className="text-primary-400 font-medium"> / {questions.length}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFlag(currentQ._id)}
                    className={`inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-sm font-medium ${
                      flagged[currentQ._id] ? 'bg-orange-100 text-orange-700' : 'text-gray-500 bg-gray-50'
                    }`}
                  >
                    <Flag className="w-4 h-4" aria-hidden="true" />
                    {flagged[currentQ._id] ? 'Flagged' : 'Flag'}
                  </button>
                </div>
                <p className="text-gray-900 font-medium text-base sm:text-lg leading-relaxed whitespace-pre-wrap">
                  {currentContent.prompt}
                </p>
                {currentContent.codeSnippet && (
                  <CodeSnippetBlock
                    code={currentContent.codeSnippet}
                    language={currentContent.codeLanguage}
                    className="mt-4"
                  />
                )}
                <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Answer options">
                  {currentQ.options?.map((opt, i) => {
                    const selected = answers[currentQ._id] === i
                    return (
                      <button
                        key={i}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => selectAnswer(i)}
                        className={`w-full text-left flex items-start gap-3 p-3.5 sm:p-4 rounded-xl border-2 min-h-[52px] transition-colors ${
                          selected
                            ? 'border-primary-500 bg-primary-50'
                            : 'border-gray-200 bg-white active:bg-gray-50'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                            selected ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span className="text-gray-900 text-base leading-snug pt-1.5">{opt.text}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="text-[11px] text-gray-400 mt-3">Tap a selected option again to clear it.</p>
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200 p-8 text-center text-gray-500">
              No questions found in this test.
            </div>
          )}
        </main>

        <aside className="hidden lg:flex w-80 flex-shrink-0 bg-white border-l border-gray-200 flex-col p-4 min-h-0">
          <div className="mb-4">
            <p className="text-xs font-semibold text-gray-500 mb-2">Question palette</p>
            <p className="text-sm text-gray-700">
              <span className="font-semibold tabular-nums">{answered}</span>
              <span className="text-gray-400"> / {questions.length} answered</span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 mb-4 text-xs">
            {[
              ['bg-primary-600', 'Current'],
              ['bg-emerald-500', 'Answered'],
              ['bg-orange-400', 'Flagged'],
              ['bg-white border border-gray-200', 'Not answered'],
            ].map(([cls, label]) => (
              <div key={label} className="flex items-center gap-1.5">
                <span className={`w-3.5 h-3.5 rounded ${cls}`} />
                <span className="text-gray-500">{label}</span>
              </div>
            ))}
          </div>
          <div className="overflow-y-auto flex-1 pr-1">{questionGrid}</div>
        </aside>
      </div>

      <footer className="flex-shrink-0 bg-white border-t border-gray-200 px-3 sm:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-3xl lg:max-w-none mx-auto grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0 || !currentQ}
              className="btn-secondary min-h-12 justify-center disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Previous</span>
              <span className="sm:hidden">Prev</span>
            </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="lg:hidden btn-secondary min-h-12 justify-center"
          >
            <LayoutGrid className="w-4 h-4" aria-hidden="true" />
            {answered}/{questions.length || 0}
          </button>
          <div className="hidden lg:flex items-center justify-center text-xs text-gray-500 tabular-nums">
            {flaggedCount > 0 ? `${flaggedCount} flagged` : 'Review from the palette'}
          </div>
          {currentIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => i + 1)}
              disabled={!currentQ}
              className="btn-primary min-h-12 justify-center"
            >
              Next
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              disabled={!currentQ || submitting}
              className="min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 text-white font-medium text-sm px-4 disabled:opacity-50"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              Submit
            </button>
          )}
        </div>
      </footer>

      {paletteOpen && (
        <div className="lg:hidden fixed inset-0 z-[90]">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            aria-label="Close question list"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[78dvh] bg-white rounded-t-2xl shadow-2xl flex flex-col pb-[env(safe-area-inset-bottom)]">
            <div className="px-4 pt-3 pb-2 flex items-center justify-between border-b border-gray-100">
              <div>
                <p className="font-semibold text-gray-900">Questions</p>
                <p className="text-xs text-gray-500">{answered} answered · {questions.length - answered} left · {flaggedCount} flagged</p>
              </div>
              <button type="button" onClick={() => setPaletteOpen(false)} className="btn-ghost min-h-11">
                Close
              </button>
            </div>
            <div className="overflow-y-auto p-4">{questionGrid}</div>
          </div>
        </div>
      )}

      {showConfirm && (
        <ExamDialog
          title="Submit this test?"
          onClose={() => setShowConfirm(false)}
        >
          <ul className="text-sm text-gray-600 space-y-1 mb-4">
            <li>Answered: <span className="font-semibold text-gray-900">{answered}</span></li>
            <li>Not answered: <span className="font-semibold text-gray-900">{Math.max(questions.length - answered, 0)}</span></li>
            <li>Flagged: <span className="font-semibold text-gray-900">{flaggedCount}</span></li>
          </ul>
          <p className="text-sm text-amber-800 bg-amber-50 rounded-xl p-3 mb-5">
            Submitting ends the test. You cannot change these answers afterward.
          </p>
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <button type="button" onClick={() => setShowConfirm(false)} className="btn-secondary flex-1 min-h-12">
              Continue test
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 min-h-12 rounded-lg bg-emerald-600 text-white font-semibold text-sm disabled:opacity-50"
            >
              {busyAction === 'submit' ? 'Submitting…' : 'Submit test'}
            </button>
          </div>
        </ExamDialog>
      )}

      {leaveOpen && (
        <ExamDialog title="Leave this exam?" dismissible={false}>
          <p className="text-sm text-gray-600 mb-4">
            The rest of the portal stays locked. Choose submit or quit before going back.
          </p>
          <div className="space-y-2 text-sm mb-5">
            <p className="rounded-xl bg-emerald-50 text-emerald-900 p-3">
              <span className="font-semibold">Submit</span> records your answers and ends the test.
            </p>
            <p className="rounded-xl bg-gray-50 text-gray-700 p-3">
              <span className="font-semibold">Quit</span> saves your answers and leaves. The timer keeps running, and you can resume until time is up.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setLeaveOpen(false)}
              className="btn-primary w-full min-h-12"
            >
              Stay in the exam
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full min-h-12 rounded-lg bg-emerald-600 text-white font-semibold text-sm disabled:opacity-50"
            >
              {busyAction === 'submit' ? 'Submitting…' : 'Submit and finish'}
            </button>
            <button
              type="button"
              onClick={handleQuit}
              disabled={submitting}
              className="btn-secondary w-full min-h-12 text-rose-700 border-rose-200"
            >
              {busyAction === 'quit' ? 'Saving…' : 'Quit and resume later'}
            </button>
          </div>
        </ExamDialog>
      )}
    </div>
  )

  const portalRoot = document.getElementById('root') || document.body
  return createPortal(shell, portalRoot)
}

function ExamDialog({ title, children, onClose, dismissible = true }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/55">
      {dismissible && (
        <button type="button" className="absolute inset-0" aria-label="Close dialog" onClick={onClose} />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-dialog-title"
        className="relative bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <h2 id="exam-dialog-title" className="font-bold text-gray-900 text-lg mb-3">{title}</h2>
        {children}
      </div>
    </div>
  )
}
