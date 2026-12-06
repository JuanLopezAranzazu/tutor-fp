import { createHighlighterCore, type HighlighterCore } from "shiki/core"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"

const LANGS: Record<string, () => Promise<unknown>> = {
  haskell: () => import("@shikijs/langs/haskell"),
  ocaml: () => import("@shikijs/langs/ocaml"),
  scala: () => import("@shikijs/langs/scala"),
  clojure: () => import("@shikijs/langs/clojure"),
  scheme: () => import("@shikijs/langs/scheme"),
  racket: () => import("@shikijs/langs/racket"),
  lisp: () => import("@shikijs/langs/lisp"),
  elixir: () => import("@shikijs/langs/elixir"),
  elm: () => import("@shikijs/langs/elm"),
  fsharp: () => import("@shikijs/langs/fsharp"),
  javascript: () => import("@shikijs/langs/javascript"),
  typescript: () => import("@shikijs/langs/typescript"),
  python: () => import("@shikijs/langs/python"),
  bash: () => import("@shikijs/langs/bash"),
  json: () => import("@shikijs/langs/json"),
}

const ALIASES: Record<string, string> = {
  hs: "haskell",
  ml: "ocaml",
  clj: "clojure",
  rkt: "racket",
  scm: "scheme",
  ex: "elixir",
  exs: "elixir",
  fs: "fsharp",
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
}

export const THEMES = { light: "github-light", dark: "github-dark" } as const

let instance: Promise<HighlighterCore> | null = null

function getHighlighter() {
  instance ??= createHighlighterCore({
    themes: [import("@shikijs/themes/github-light"), import("@shikijs/themes/github-dark")],
    langs: [],
    engine: createJavaScriptRegexEngine(),
  })
  return instance
}

export const normalizeLang = (lang?: string) => {
  const l = (lang ?? "").toLowerCase()
  return ALIASES[l] ?? l
}

/** Devuelve HTML resaltado, o null si el lenguaje no está soportado (se muestra texto plano). */
export async function highlight(code: string, lang?: string): Promise<string | null> {
  const id = normalizeLang(lang)
  const loader = LANGS[id]
  if (!loader) return null
  const hl = await getHighlighter()
  if (!hl.getLoadedLanguages().includes(id)) await hl.loadLanguage(loader() as never)
  return hl.codeToHtml(code, { lang: id, themes: THEMES, defaultColor: false })
}
