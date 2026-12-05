import { useState, useRef } from 'react'
import { questionService } from '../../services'
import { Upload, Download, FileSpreadsheet, FileText, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'

const SAMPLE_CSV = [
  'questionText,codeSnippet,codeLanguage,option1,option2,option3,option4,correctOption,marks,explanation',
  '"Which keyword defines a function in Python?",,,function,def,func,define,2,2,"Python uses def to define functions"',
  '"What is the output of the following code?","x = 4\ny = x\nx = 9\nprint(y)",python,4,9,13,Error,A,1,"y keeps the value 4 assigned earlier"',
].join('\n')

const SAMPLE_TXT = `Q: What is the output of the following code?

x = 4
y = x
x = 9
print(y)
A) 4
B) 9
C) 13
D) Error
ANS: A
MARKS: 1

Q: What is printed by the following code?

if 10 > 5:
    print('Yes')
else:
    print('No')
A) Yes
B) No
C) 10
D) Error
ANS: A
MARKS: 1`

export default function BulkQuestionImporter({ testId, onImported }) {
  const [mode, setMode] = useState('file') // file | text
  const [file, setFile] = useState(null)
  const [rawText, setRawText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [skippedErrors, setSkippedErrors] = useState([])
  const [importError, setImportError] = useState('')
  const fileInputRef = useRef(null)

  const downloadCsvTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'excellup-questions-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const downloadTxtTemplate = () => {
    const blob = new Blob([SAMPLE_TXT], { type: 'text/plain;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'excellup-questions-template.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleUpload = async () => {
    if (mode === 'file' && !file) {
      return toast.error('Please select a .csv, .xlsx, or .txt file')
    }
    if (mode === 'text' && !rawText.trim()) {
      return toast.error('Please paste formatted questions')
    }

    setUploading(true)
    setSkippedErrors([])
    setImportError('')
    try {
      let res
      if (mode === 'file') {
        const fd = new FormData()
        fd.append('file', file)
        res = await questionService.importFile(testId, fd)
      } else {
        res = await questionService.importFile(testId, { rawText })
      }
      const { imported, withCodeCount = 0, errors = [] } = res.data?.data || {}
      const codeSuffix = withCodeCount > 0 ? ` (${withCodeCount} with code formatting)` : ''
      toast.success(`Imported ${imported} question${imported === 1 ? '' : 's'}${codeSuffix}!`)
      if (errors.length > 0) {
        setSkippedErrors(errors)
        toast(`${errors.length} block(s)/row(s) skipped due to format issues`, { icon: '⚠️' })
      }
      setFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setRawText('')
      onImported?.()
    } catch (err) {
      const msg = err.response?.data?.message || 'Import failed'
      setImportError(msg)
      toast.error(msg)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="card p-5 space-y-4 border border-indigo-100 bg-indigo-50/30">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-primary-600" />
            Bulk Import Questions (CSV, Excel .xlsx, or Text)
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Automatically detects questions, options (A–D), correct answer, marks, and explanations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={downloadCsvTemplate} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> CSV Template
          </button>
          <button type="button" onClick={downloadTxtTemplate} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" /> TXT Format
          </button>
        </div>
      </div>

      <div className="flex gap-2 text-xs">
        <button
          type="button"
          onClick={() => setMode('file')}
          className={`px-3 py-1.5 rounded-lg font-semibold ${mode === 'file' ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 border border-gray-200'}`}
        >
          Upload File (.csv / .xlsx / .txt)
        </button>
        <button
          type="button"
          onClick={() => setMode('text')}
          className={`px-3 py-1.5 rounded-lg font-semibold ${mode === 'text' ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 border border-gray-200'}`}
        >
          Paste Formatted Questions
        </button>
      </div>

      {mode === 'file' ? (
        <div className="bg-white border-2 border-dashed border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-gray-600">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.txt"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null)
                setImportError('')
              }}
              className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
            />
            <p className="text-[11px] text-gray-500 mt-1.5">
              Excel/CSV columns: <code>questionText, codeSnippet (optional), codeLanguage (optional), option1–4, correctOption (1-4 or A-D), marks, explanation</code>
            </p>
            <p className="text-[11px] text-gray-500 mt-0.5">
              TXT format supports multi-line &amp; indented code after <code>Q:</code> (or inside <code>```python ... ```</code> / <code>CODE:</code>) right before options <code>A)–D)</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading || !file}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 disabled:opacity-50 flex-shrink-0"
          >
            <Upload className="w-4 h-4" /> {uploading ? 'Importing...' : 'Import File'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={6}
            className="input-field font-mono text-xs bg-white"
            placeholder={SAMPLE_TXT}
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-gray-500 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Code blocks between <code>Q:</code> and <code>A)</code> preserve indentation automatically.
            </span>
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading || !rawText.trim()}
              className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 disabled:opacity-50"
            >
              <Upload className="w-4 h-4" /> {uploading ? 'Importing...' : 'Parse & Import'}
            </button>
          </div>
        </div>
      )}

      {importError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
          <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
          <span>{importError}</span>
        </div>
      )}

      {skippedErrors.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
          <p className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            {skippedErrors.length} skipped item{skippedErrors.length === 1 ? '' : 's'}:
          </p>
          <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-800">
            {skippedErrors.slice(0, 5).map((e, i) => (
              <li key={i}>Line/Block {e.line}: {e.reason}</li>
            ))}
            {skippedErrors.length > 5 && <li>…and {skippedErrors.length - 5} more</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
