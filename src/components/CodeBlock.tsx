import { useEffect, useState } from 'react'

import { highlight, type CodeLang } from '../lib/highlight'

interface CodeBlockProps {
  /** The code exactly as it should be copied. */
  code: string
  /** Grammar to tokenize with; `text` (or anything unknown) renders verbatim. */
  lang?: CodeLang
  /** `compact` is the card-sized snippet (smaller padding and type). */
  variant?: 'block' | 'compact'
}

/**
 * A `<pre>` code block with VS Code colors (see `lib/highlight.ts`).
 *
 * The first render is the plain code string, so the block is readable before the
 * highlighter resolves (and stays readable if it never does); the tokenized HTML swaps
 * in when ready. Layout classes match the plain blocks they replace, so nothing moves.
 */
export function CodeBlock({ code, lang = 'ts', variant = 'block' }: CodeBlockProps) {
  const [html, setHtml] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setHtml(null)
    void highlight(code, lang).then((result) => {
      if (!cancelled && result !== '') setHtml(result)
    })
    return () => {
      cancelled = true
    }
  }, [code, lang])

  const shell =
    variant === 'compact'
      ? 'overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-code p-3 text-xs font-mono border border-border'
      : 'overflow-x-auto rounded-lg bg-code p-4 text-sm font-mono leading-7 border border-border text-foreground'

  return (
    <pre className={shell}>
      {html === null ? (
        <code>{code}</code>
      ) : (
        <code className="shiki-code" dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </pre>
  )
}
