const looksLikeCodeLine = (rawLine) => {
  const trimmed = String(rawLine || '').trim()
  if (!trimmed) return false
  if (/^[ \t]{2,}/.test(rawLine)) return true
  if (
    /^(def |class |for |while |if |elif |else:|try:|except|finally:|with |import |from |return\b|print\s*\(|let |const |var |function |console\.|public |private |#include|SELECT\b|CREATE\b)/i.test(
      trimmed
    )
  ) {
    return true
  }
  return /[={};<>]|\w+\([^)]*\)/.test(trimmed) && !trimmed.endsWith('?')
}

const normalizeSnippet = (raw) => {
  if (!raw) return null
  const lines = String(raw).replace(/\r\n?/g, '\n').split('\n')
  while (lines.length > 0 && lines[0].trim() === '') lines.shift()
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop()
  if (lines.length === 0) return null

  const nonEmpty = lines.filter((l) => l.trim() !== '')
  const minIndent = nonEmpty.reduce((min, l) => {
    const match = l.match(/^[ \t]*/)
    return Math.min(min, match ? match[0].length : 0)
  }, Infinity)

  return lines
    .map((l) => (l.trim() === '' ? '' : l.slice(Number.isFinite(minIndent) ? minIndent : 0).replace(/\s+$/, '')))
    .join('\n')
}

/**
 * Splits a question's prompt text and code snippet cleanly.
 * Supports explicit `codeSnippet` fields, fenced ```lang ... ``` blocks,
 * and multi-line/blank-line-separated code inside `questionText`.
 */
export function resolveQuestionContent(question) {
  if (!question) {
    return { prompt: '', codeSnippet: null, codeLanguage: null }
  }

  const rawText = String(question.questionText || '').replace(/\r\n?/g, '\n')
  const explicitCode = normalizeSnippet(question.codeSnippet)
  const explicitLang = question.codeLanguage ? String(question.codeLanguage).trim() : null

  if (explicitCode) {
    return {
      prompt: rawText,
      codeSnippet: explicitCode,
      codeLanguage: explicitLang,
    }
  }

  const fenceMatch = rawText.match(/```([a-zA-Z0-9_+-]*)[ \t]*\n([\s\S]*?)```/)
  if (fenceMatch) {
    const prompt = rawText.replace(fenceMatch[0], '').replace(/\n{3,}/g, '\n\n').trim()
    const codeSnippet = normalizeSnippet(fenceMatch[2])
    const codeLanguage = fenceMatch[1]?.trim() || explicitLang || null
    return {
      prompt: prompt || 'Evaluate the following code:',
      codeSnippet: codeSnippet || null,
      codeLanguage,
    }
  }

  if (rawText.includes('\n')) {
    const lines = rawText.split('\n')
    const blankIdx = lines.findIndex((l, idx) => idx > 0 && l.trim() === '')
    if (blankIdx > 0) {
      const afterBlank = lines.slice(blankIdx + 1)
      const nonEmptyAfter = afterBlank.filter((l) => l.trim() !== '')
      if (
        nonEmptyAfter.length > 0 &&
        (nonEmptyAfter.some((l) => looksLikeCodeLine(l)) || !nonEmptyAfter[nonEmptyAfter.length - 1].trim().endsWith('?'))
      ) {
        return {
          prompt: lines.slice(0, blankIdx).join(' ').replace(/\s+/g, ' ').trim(),
          codeSnippet: normalizeSnippet(afterBlank.join('\n')),
          codeLanguage: explicitLang,
        }
      }
    }

    const firstCodeIdx = lines.findIndex((l, idx) => idx > 0 && looksLikeCodeLine(l))
    if (firstCodeIdx > 0) {
      return {
        prompt: lines.slice(0, firstCodeIdx).join(' ').replace(/\s+/g, ' ').trim(),
        codeSnippet: normalizeSnippet(lines.slice(firstCodeIdx).join('\n')),
        codeLanguage: explicitLang,
      }
    }
  }

  return {
    prompt: rawText,
    codeSnippet: null,
    codeLanguage: explicitLang,
  }
}
