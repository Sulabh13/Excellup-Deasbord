import { useState } from 'react'
import { questionService } from '../../services'
import { Upload, Download, FileSpreadsheet, FileText, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'

const SAMPLE_CSV = [
  'questionText,option1,option2,option3,option4,correctOption,marks,explanation',
  '"Which keyword defines a function in Python?",function,def,func,define,2,2,"Python uses def to define functions"',
  '"What is the output of typeof [] in JavaScript?",array,object,list,undefined,B,1,"Arrays are objects in JavaScript"',
].join('\n')

const SAMPLE_TXT = `Q: Which hook manages state in React?
A) useEffect
B) useState
C) useRef
D) useMemo
ANS: B
MARKS: 2
EXP: useState manages local component state.

Q: Which HTTP method is idempotent for updating a full resource?
A) POST
B) PUT
C) PATCH
D) CONNECT
ANS: B
MARKS: 1`

export default function BulkQuestionImporter({ testId, onImported }) {
  const [mode, setMode] = useState('file') // file | text
  const [file, setFile] = useState(null)
  const [rawText, setRawText] = useState('')
  const [uploading, setUploading] = useState(false)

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
    try {
      let res
      if (mode === 'file') {
        const fd = new FormData()
        fd.append('file', file)
        res = await questionService.importFile(testId, fd)
      } else {
        res = await questionService.importFile(testId, { rawText })
      }
      const { imported, errors = [] } = res.data?.data || {}
      toast.success(`Imported ${imported} question${imported === 1 ? '' : 's'}!`)
      if (errors.length > 0) {
        toast(`${errors.length} row(s) skipped due to format issues`, { icon: '⚠️' })
      }
      setFile(null)
      setRawText('')
      onImported?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed')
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
              type="file"
              accept=".csv,.xlsx,.txt"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
            />
            <p className="text-[11px] text-gray-400 mt-1.5">
              Excel/CSV columns: <code>questionText, option1, option2, option3, option4, correctOption (1-4 or A-D), marks, explanation</code>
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
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Separate each question block by a blank line.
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
    </div>
  )
}
