/**
 * Syntax highlighting for the docs' code blocks, with VS Code's own themes.
 *
 * The site renders code as plain strings (`<pre><code>{code}</code></pre>`), so a
 * comment and a keyword looked identical. Shiki runs the real TextMate grammars and
 * `light-plus`/`dark-plus` are VS Code's default theme pair, so a block looks exactly
 * like it would in the editor the reader uses.
 *
 * Kept out of the components on purpose: the highlighter is one async singleton for the
 * whole page, and results are memoized per `lang + code` so re-renders (route changes,
 * theme toggles) never re-tokenize a block.
 *
 * Everything shiki ships is imported **dynamically**: it is a sizeable dependency that
 * only matters after first paint, so it lands in its own lazy chunk instead of the app
 * bundle. The imports are fine-grained (`shiki/core` + one module per language): the
 * full `shiki` bundle carries every grammar, and this site needs six.
 */
import type { HighlighterCore } from 'shiki/core'

/** Languages the docs actually use; `text` (the tree layouts) is never highlighted. */
export type CodeLang = 'ts' | 'tsx' | 'bash' | 'json' | 'rust' | 'yaml' | 'text'

let highlighter: Promise<HighlighterCore> | undefined

function loadHighlighter(): Promise<HighlighterCore> {
  highlighter ??= (async () => {
    const [
      { createHighlighterCore },
      { createJavaScriptRegexEngine },
      { default: lightPlus },
      { default: darkPlus },
      { default: ts },
      { default: tsx },
      { default: bash },
      { default: json },
      { default: rust },
      { default: yaml },
    ] = await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
      import('shiki/themes/light-plus.mjs'),
      import('shiki/themes/dark-plus.mjs'),
      import('shiki/langs/ts.mjs'),
      import('shiki/langs/tsx.mjs'),
      import('shiki/langs/bash.mjs'),
      import('shiki/langs/json.mjs'),
      import('shiki/langs/rust.mjs'),
      import('shiki/langs/yaml.mjs'),
    ])

    return createHighlighterCore({
      themes: [lightPlus, darkPlus],
      langs: [ts, tsx, bash, json, rust, yaml],
      // The JS RegExp engine: no Oniguruma wasm download. `forgiving` skips the rare
      // grammar pattern JS regexes cannot express instead of failing the whole block.
      engine: createJavaScriptRegexEngine({ forgiving: true }),
    })
  })()
  return highlighter
}

/** Tokenized HTML memoized per block, so a re-render is a map lookup. */
const cache = new Map<string, string>()

/**
 * One code block, tokenized into `<span>`s that carry both themes' colors as CSS
 * variables (`--shiki-light` / `--shiki-dark`); `index.css` picks the active one.
 *
 * Resolves to the block's inner HTML (no `<pre>`/`<code>` wrapper), already escaped by
 * the tokenizer. `text` resolves to an empty string: callers render it verbatim.
 */
export function highlight(code: string, lang: CodeLang = 'ts'): Promise<string> {
  if (lang === 'text') return Promise.resolve('')

  const key = `${lang}\0${code}`
  const cached = cache.get(key)
  if (cached !== undefined) return Promise.resolve(cached)

  return loadHighlighter().then((instance) => {
    const html = instance.codeToHtml(code, {
      lang,
      themes: { light: 'light-plus', dark: 'dark-plus' },
      // Emit only the variables: the site's own `bg-code` surface stays the background.
      defaultColor: false,
      structure: 'inline',
    })
    cache.set(key, html)
    return html
  })
}
