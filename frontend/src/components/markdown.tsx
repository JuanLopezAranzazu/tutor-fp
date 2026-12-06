import { CheckIcon, CopyIcon } from "lucide-react"
import { Children, isValidElement, memo, useEffect, useState, type ReactElement, type ReactNode } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import rehypeKatex from "rehype-katex"
import remarkGfm from "remark-gfm"
import remarkMath from "remark-math"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { highlight, normalizeLang } from "@/lib/highlighter"
import { cn } from "@/lib/utils"

const remarkPlugins = [remarkGfm, remarkMath]
const rehypePlugins = [rehypeKatex]

/** Copia texto al portapapeles y avisa con un toast. */
export async function copyText(text: string, okMessage = "Copiado") {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(okMessage)
  } catch {
    toast.error("No se pudo copiar. Selecciona el texto y cópialo manualmente.")
  }
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [html, setHtml] = useState<string | null>(null)
  const [state, setState] = useState<"loading" | "done">("loading")
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    setState("loading")
    highlight(code, lang)
      .then((out) => !cancelled && setHtml(out))
      .catch(() => !cancelled && setHtml(null))
      .finally(() => !cancelled && setState("done"))
    return () => {
      cancelled = true
    }
  }, [code, lang])

  const onCopy = async () => {
    await copyText(code, "Código copiado")
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <figure className="max-w-full min-w-0 overflow-hidden rounded-lg border bg-muted/40">
      <figcaption className="flex items-center justify-between border-b bg-muted/60 py-1 pr-1 pl-3">
        <span className="font-mono text-xs text-muted-foreground">{normalizeLang(lang) || "texto"}</span>
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" onClick={onCopy}>
          {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
          {copied ? "Copiado" : "Copiar"}
        </Button>
      </figcaption>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Bloque de código">
        {html ? (
          // Shiki escapa el contenido; el HTML solo contiene <pre><code><span style>.
          <div dangerouslySetInnerHTML={{ __html: html }} />
        ) : state === "loading" ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        ) : (
          <pre className="m-0 w-max min-w-full p-4 font-mono text-[0.8125rem] leading-6">
            <code>{code}</code>
          </pre>
        )}
      </div>
    </figure>
  )
}

const components: Components = {
  pre({ children }) {
    const child = Children.toArray(children)[0]
    if (isValidElement(child)) {
      const el = child as ReactElement<{ className?: string; children?: ReactNode }>
      const lang = /language-([\w+-]+)/.exec(el.props.className ?? "")?.[1]
      const code = String(el.props.children ?? "").replace(/\n$/, "")
      return <CodeBlock code={code} lang={lang} />
    }
    return <pre>{children}</pre>
  },
  a({ href, children }) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    )
  },
  table({ children }) {
    return (
      <div className="overflow-x-auto rounded-lg">
        <table>{children}</table>
      </div>
    )
  },
}

interface MarkdownProps {
  children: string
  className?: string
}

/** Markdown con GFM, matemáticas (KaTeX) y código resaltado (Shiki). */
export const Markdown = memo(function Markdown({ children, className }: MarkdownProps) {
  return (
    <div className={cn("md", className)}>
      <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
})
