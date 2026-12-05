import { useState, useEffect, useCallback } from 'react'
import { testService, questionService, batchService, subjectService } from '../../services'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import Breadcrumbs from '../../components/ui/Breadcrumbs'
import BulkQuestionImporter from '../../components/tests/BulkQuestionImporter'
import CodeSnippetBlock from '../../components/tests/CodeSnippetBlock'
import { resolveQuestionContent } from '../../utils/questionFormat'
import { CheckCircle, ChevronRight, ChevronLeft, Pencil, Trash2, Calendar, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

const STEPS = ['Test Details', 'Add Questions', 'Review & Publish']
const DURATION_PRESETS = [15, 30, 45, 60, 90, 120]

const formatDateInput = (d) => d.toISOString().slice(0, 10)

export default function CreateTestPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const basePath = user?.role === 'teacher' ? '/teacher' : '/admin'

  const [step, setStep] = useState(0)
  const [testId, setTestId] = useState(null)
  const [test, setTest] = useState(null)
  const [questions, setQuestions] = useState([])
  const [batches, setBatches] = useState([])
  const [subjects, setSubjects] = useState([])
  const [selectedBatches, setSelectedBatches] = useState([])
  const [scheduleMode, setScheduleMode] = useState('open7') // open7 | today | custom
  const [saving, setSaving] = useState(false)
  const [correctOption, setCorrectOption] = useState(0)
  const [editingQuestionId, setEditingQuestionId] = useState(null)
  const [showBulkImporter, setShowBulkImporter] = useState(false)

  const today = new Date()
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)

  const { register, handleSubmit, formState: { errors }, watch, setValue } = useForm({
    defaultValues: {
      duration: 30,
      passingPercentage: 40,
      startDate: formatDateInput(today),
      startTimeClock: '09:00',
      endDate: formatDateInput(nextWeek),
      endTimeClock: '23:59',
    },
  })
  const { register: regQ, handleSubmit: hsQ, reset: resetQ, setValue: setValQ } = useForm({
    defaultValues: { marks: 1 },
  })

  useEffect(() => {
    batchService.getAll().then((r) => setBatches(r.data.data || [])).catch(() => {})
    subjectService.getAll().then((r) => setSubjects(r.data.data || [])).catch(() => {})
  }, [])

  const reloadQuestions = useCallback(async (id) => {
    const target = id || testId
    if (!target) return
    const qRes = await questionService.getByTest(target)
    setQuestions(qRes.data.data || [])
  }, [testId])

  const applySchedulePreset = (mode) => {
    setScheduleMode(mode)
    const now = new Date()
    if (mode === 'open7') {
      const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
      setValue('startDate', formatDateInput(now))
      setValue('startTimeClock', '00:00')
      setValue('endDate', formatDateInput(end))
      setValue('endTimeClock', '23:59')
    } else if (mode === 'today') {
      setValue('startDate', formatDateInput(now))
      setValue('startTimeClock', '00:00')
      setValue('endDate', formatDateInput(now))
      setValue('endTimeClock', '23:59')
    }
  }

  const toggleBatch = (id) => {
    setSelectedBatches((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  // Step 1: Save test details
  const onSaveTest = async (data) => {
    if (selectedBatches.length === 0) {
      return toast.error('Please assign at least one batch')
    }

    const startTime = data.startDate
      ? new Date(`${data.startDate}T${data.startTimeClock || '00:00'}:00`)
      : null
    const endTime = data.endDate
      ? new Date(`${data.endDate}T${data.endTimeClock || '23:59'}:00`)
      : null

    if (startTime && endTime && endTime <= startTime) {
      return toast.error('End date/time must be after start date/time')
    }

    setSaving(true)
    try {
      const payload = {
        title: data.title,
        batch: selectedBatches[0],
        batches: selectedBatches,
        subject: data.subjectId || null,
        duration: Number(data.duration),
        passingPercentage: Number(data.passingPercentage) || 40,
        negativeMarking: Boolean(data.negativeMarking),
        negativeMarkValue: Number(data.negativeMarkValue) || 0,
        shuffleQuestions: Boolean(data.shuffleQuestions),
        allowMultipleAttempts: Boolean(data.allowMultipleAttempts),
        instructions: data.instructions || '',
        startTime,
        endTime,
        status: 'draft',
      }
      const res = testId
        ? await testService.update(testId, payload)
        : await testService.create(payload)
      const saved = res.data.data
      setTestId(saved._id)
      setTest(saved)
      toast.success('Test details saved!')
      setStep(1)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving test')
    } finally {
      setSaving(false)
    }
  }

  // Step 2: Add or Update Question (Google Forms style)
  const onSaveQuestion = async (data) => {
    if (!data.questionText?.trim() && !data.codeSnippet?.trim()) {
      return toast.error('Please enter a question or code snippet')
    }
    const options = [0, 1, 2, 3].map((i) => ({
      text: (data[`option_${i}`] || '').trim(),
      isCorrect: i === correctOption,
    }))
    if (options.some((o) => !o.text)) return toast.error('All 4 options are required')

    setSaving(true)
    try {
      const qPayload = {
        questionText: (data.questionText || '').trim() || 'Evaluate the following code:',
        codeSnippet: data.codeSnippet || null,
        codeLanguage: data.codeLanguage || null,
        options,
        explanation: data.explanation || null,
        marks: Number(data.marks) || 1,
      }

      if (editingQuestionId) {
        await questionService.update(editingQuestionId, qPayload)
        toast.success('Question updated!')
        setEditingQuestionId(null)
      } else {
        await questionService.add(testId, qPayload)
        toast.success('Question added!')
      }
      await reloadQuestions()
      resetQ({
        questionText: '',
        codeSnippet: '',
        codeLanguage: '',
        explanation: '',
        marks: 1,
        option_0: '',
        option_1: '',
        option_2: '',
        option_3: '',
      })
      setCorrectOption(0)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving question')
    } finally {
      setSaving(false)
    }
  }

  const startEditQuestion = (q) => {
    setEditingQuestionId(q._id)
    setValQ('questionText', q.questionText)
    setValQ('codeSnippet', q.codeSnippet || '')
    setValQ('codeLanguage', q.codeLanguage || '')
    setValQ('marks', q.marks || 1)
    setValQ('explanation', q.explanation || '')
    q.options.forEach((opt, i) => setValQ(`option_${i}`, opt.text))
    const corrIdx = q.options.findIndex((o) => o.isCorrect)
    setCorrectOption(corrIdx >= 0 ? corrIdx : 0)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEditQuestion = () => {
    setEditingQuestionId(null)
    resetQ({
      questionText: '',
      codeSnippet: '',
      codeLanguage: '',
      explanation: '',
      marks: 1,
      option_0: '',
      option_1: '',
      option_2: '',
      option_3: '',
    })
    setCorrectOption(0)
  }

  const handleDeleteQuestion = async (qId) => {
    try {
      await questionService.delete(qId)
      if (editingQuestionId === qId) cancelEditQuestion()
      toast.success('Question removed')
      reloadQuestions()
    } catch {
      toast.error('Failed to delete question')
    }
  }

  // Step 3: Publish
  const handlePublish = async (status) => {
    setSaving(true)
    try {
      await testService.update(testId, { status })
      toast.success(status === 'active' ? 'Test is now LIVE!' : status === 'scheduled' ? 'Test scheduled!' : 'Saved as draft')
      navigate(`${basePath}/tests`)
    } catch {
      toast.error('Failed to update test status')
    } finally {
      setSaving(false)
    }
  }

  const negativeMarking = watch('negativeMarking')
  const currentDuration = Number(watch('duration') || 30)
  const totalCalculatedMarks = questions.reduce((s, q) => s + (q.marks || 1), 0)

  return (
    <div className="space-y-6 animate-fade-in">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: basePath },
          { label: 'MCQ Tests', to: `${basePath}/tests` },
          { label: 'Create Test' },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-gray-900">Create MCQ Test</h1>
        {testId && (
          <span className="text-xs font-semibold bg-primary-50 text-primary-700 px-3 py-1 rounded-full">
            {questions.length} Questions • {totalCalculatedMarks} Total Marks
          </span>
        )}
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {STEPS.map((s, i) => (
          <button
            type="button"
            key={s}
            disabled={i > 0 && !testId}
            onClick={() => { if (i === 0 || testId) setStep(i) }}
            className="flex items-center gap-2 flex-shrink-0 disabled:opacity-50"
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${i < step ? 'bg-green-500 text-white' : i === step ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
              {i < step ? <CheckCircle className="w-5 h-5" /> : i + 1}
            </div>
            <span className={`text-sm font-medium ${i === step ? 'text-primary-600' : 'text-gray-500'}`}>{s}</span>
            {i < STEPS.length - 1 && <ChevronRight className="w-4 h-4 text-gray-300" />}
          </button>
        ))}
      </div>

      {/* STEP 1: Test Details */}
      {step === 0 && (
        <div className="card">
          <form onSubmit={handleSubmit(onSaveTest)} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Test Title *</label>
                <input {...register('title', { required: 'Required' })} className="input-field" placeholder="e.g. React Hooks & State — Weekly Quiz" />
                {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title.message}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Assign Batches * (Select one or multiple)</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto p-2.5 border border-gray-200 rounded-xl bg-gray-50">
                  {batches.map((b) => {
                    const checked = selectedBatches.includes(b._id)
                    return (
                      <label
                        key={b._id}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs border transition-colors ${
                          checked ? 'bg-primary-50 border-primary-300 text-primary-900 font-semibold' : 'bg-white border-gray-200 text-gray-700'
                        }`}
                      >
                        <input type="checkbox" checked={checked} onChange={() => toggleBatch(b._id)} className="w-4 h-4 text-primary-600 rounded" />
                        <span className="truncate">{b.name}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                <select {...register('subjectId')} className="input-field">
                  <option value="">General / All Subjects</option>
                  {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Passing Percentage (%)</label>
                <input type="number" min="0" max="100" {...register('passingPercentage')} className="input-field" />
              </div>

              {/* Duration with Quick Presets */}
              <div className="sm:col-span-2 bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-primary-600" /> Exam Duration (Minutes) *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DURATION_PRESETS.map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => setValue('duration', m)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          currentDuration === m ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-primary-50'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
                <input type="number" {...register('duration', { required: 'Required', min: 1 })} className="input-field w-40" />
              </div>

              {/* Clean Date & Time Window Presets */}
              <div className="sm:col-span-2 bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-primary-600" /> Test Availability Window
                  </label>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {[
                      ['open7', 'Open 7 Days'],
                      ['today', 'Today Only'],
                      ['custom', 'Custom Window'],
                    ].map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        onClick={() => applySchedulePreset(key)}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          scheduleMode === key ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 border border-gray-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
                      <input type="date" {...register('startDate')} onChange={(e) => { setValue('startDate', e.target.value); setScheduleMode('custom') }} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Start Time</label>
                      <input type="time" {...register('startTimeClock')} onChange={(e) => { setValue('startTimeClock', e.target.value); setScheduleMode('custom') }} className="input-field" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
                      <input type="date" {...register('endDate')} onChange={(e) => { setValue('endDate', e.target.value); setScheduleMode('custom') }} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">End Time</label>
                      <input type="time" {...register('endTimeClock')} onChange={(e) => { setValue('endTimeClock', e.target.value); setScheduleMode('custom') }} className="input-field" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" {...register('negativeMarking')} className="w-4 h-4" /> Negative Marking
                </label>
                {negativeMarking && (
                  <input type="number" step="0.25" {...register('negativeMarkValue')} className="input-field w-28" placeholder="e.g. 0.25" />
                )}
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" {...register('shuffleQuestions')} className="w-4 h-4" /> Shuffle Questions
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" {...register('allowMultipleAttempts')} className="w-4 h-4" /> Allow Retakes
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Instructions</label>
                <textarea {...register('instructions')} rows={2} className="input-field" placeholder="Add test rules & instructions for students..." />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2 px-8">
                {saving ? 'Saving...' : 'Save & Add Questions'} <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STEP 2: Add Questions (Single Google-Forms Style + Bulk File Import) */}
      {step === 1 && testId && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-gray-500 text-sm">
              <strong>{questions.length}</strong> question{questions.length !== 1 ? 's' : ''} added ({totalCalculatedMarks} Marks)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBulkImporter((v) => !v)}
                className="btn-secondary text-xs py-2"
              >
                {showBulkImporter ? 'Hide File Import' : 'Import from CSV / Excel / TXT'}
              </button>
              <button type="button" onClick={() => setStep(2)} className="btn-primary flex items-center gap-2 text-xs py-2">
                Review & Publish <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showBulkImporter && (
            <BulkQuestionImporter testId={testId} onImported={() => reloadQuestions()} />
          )}

          <div className="card border-t-4 border-t-primary-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">
                {editingQuestionId ? 'Edit Question' : `Question #${questions.length + 1}`}
              </h3>
              {editingQuestionId && (
                <button type="button" onClick={cancelEditQuestion} className="text-xs text-gray-500 hover:text-gray-800 underline">
                  Cancel Edit
                </button>
              )}
            </div>
            <form onSubmit={hsQ(onSaveQuestion)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Question *</label>
                <textarea {...regQ('questionText')} rows={2} className="input-field" placeholder="Type your question (or paste code below / after a blank line)..." />
              </div>
              <div className="grid sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Code Snippet <span className="text-gray-400 font-normal">(Optional — preserves indentation)</span>
                  </label>
                  <textarea
                    {...regQ('codeSnippet')}
                    rows={4}
                    className="input-field font-mono text-xs"
                    placeholder={"x = 4\nif x > 2:\n    print('Yes')"}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Language</label>
                  <select {...regQ('codeLanguage')} className="input-field text-sm">
                    <option value="">Auto / Generic</option>
                    <option value="python">Python</option>
                    <option value="javascript">JavaScript</option>
                    <option value="c">C</option>
                    <option value="cpp">C++</option>
                    <option value="java">Java</option>
                    <option value="sql">SQL</option>
                    <option value="html">HTML</option>
                    <option value="css">CSS</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Options (click radio to mark correct answer)</label>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className={`flex items-center gap-2.5 p-2.5 rounded-xl border-2 transition-all ${correctOption === i ? 'border-green-400 bg-green-50' : 'border-gray-100 bg-gray-50'}`}>
                      <input type="radio" checked={correctOption === i} onChange={() => setCorrectOption(i)} className="w-4 h-4 text-green-600 flex-shrink-0" />
                      <span className="font-semibold text-gray-600 w-5 flex-shrink-0">{String.fromCharCode(65 + i)}.</span>
                      <input {...regQ(`option_${i}`)} className="flex-1 bg-transparent outline-none text-sm" placeholder={`Option ${String.fromCharCode(65 + i)}`} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Marks</label>
                  <input type="number" {...regQ('marks')} min={1} className="input-field" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Explanation (Optional)</label>
                  <input {...regQ('explanation')} className="input-field" placeholder="Shown to students after results are published..." />
                </div>
              </div>
              <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                {saving ? 'Saving...' : editingQuestionId ? 'Save Updated Question' : '+ Add Question & Next'}
              </button>
            </form>
          </div>

          {questions.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-900">Added Questions ({questions.length})</h3>
              {questions.map((q, i) => {
                const { prompt, codeSnippet, codeLanguage } = resolveQuestionContent(q)
                return (
                <div key={q._id} className={`card p-4 border-l-4 ${editingQuestionId === q._id ? 'border-l-amber-500 bg-amber-50/30' : 'border-l-primary-500'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 text-sm whitespace-pre-wrap">
                        <span className="text-primary-600 font-bold mr-2">Q{i + 1}.</span>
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
                      <div className="grid sm:grid-cols-2 gap-1.5 mt-2">
                        {q.options.map((o, j) => (
                          <span key={j} className={`text-xs px-2.5 py-1 rounded-lg ${o.isCorrect ? 'bg-green-100 text-green-800 font-semibold' : 'bg-gray-50 text-gray-600'}`}>
                            {String.fromCharCode(65 + j)}. {o.text}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="text-xs font-semibold text-gray-500 mr-1">{q.marks}m</span>
                      <button type="button" onClick={() => startEditQuestion(q)} className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg" title="Edit Question">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => handleDeleteQuestion(q._id)} className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg" title="Delete Question">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Review & Publish */}
      {step === 2 && test && (
        <div className="card space-y-5">
          <h3 className="font-semibold text-gray-900">Review & Publish</h3>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              ['Title', test.title],
              ['Assigned Batches', `${selectedBatches.length} batch(es)`],
              ['Duration', `${test.duration} minutes`],
              ['Total Marks', totalCalculatedMarks],
              ['Questions Added', questions.length],
              ['Passing %', `${test.passingPercentage}%`],
            ].map(([k, v]) => (
              <div key={k} className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-400">{k}</p>
                <p className="font-semibold text-gray-900 mt-0.5">{v}</p>
              </div>
            ))}
          </div>
          {questions.length === 0 && (
            <p className="text-amber-600 bg-amber-50 rounded-xl p-4 text-sm">
              ⚠️ No questions added yet. Add at least one question before publishing.
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary flex items-center gap-2">
              <ChevronLeft className="w-4 h-4" /> Back to Questions
            </button>
            <button type="button" onClick={() => handlePublish('draft')} disabled={saving} className="btn-secondary flex-1">
              Save as Draft
            </button>
            <button type="button" onClick={() => handlePublish('active')} disabled={saving || questions.length === 0} className="btn-primary flex-1">
              {saving ? 'Publishing...' : 'Publish Live Now'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
