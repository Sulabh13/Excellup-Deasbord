import { useState } from 'react'
import { Code2, Copy, Check } from 'lucide-react'

export default function CodeSnippetBlock({
  code,
  language,
  compact = false,
  showCopy = false,
  className = '',
}) {
  const [copied, setCopied] = useState(false)

  if (!code) return null

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  }

  return (
    <div
      className={`rounded-xl overflow-hidden border border-slate-800 bg-slate-950 text-slate-100 shadow-sm ${className}`}
    >
      <div className="bg-slate-900 border-b border-slate-800 px-3 py-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-300">
          <Code2 className="w-3.5 h-3.5 text-primary-400" aria-hidden="true" />
          {language || 'Code'}
        </span>
        {showCopy && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition-colors"
            title="Copy code"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        )}
      </div>
      <pre
        className={`${
          compact ? 'p-3 text-xs' : 'p-3.5 sm:p-4 text-xs sm:text-[13px]'
        } overflow-x-auto font-mono leading-relaxed text-slate-100 whitespace-pre m-0`}
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}
