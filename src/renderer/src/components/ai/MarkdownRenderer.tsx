import { useState, useMemo, type ReactElement } from 'react'
import { Check, Copy } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useT } from '../../i18n'

interface MarkdownRendererProps {
  content: string
}

export function sanitizeMarkdownContent(raw: string): string {
  if (!raw) return ''
  let text = raw.replace(/\r\n/g, '\n')
  text = text
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/<(?:editor[_-]?action|code[_-]?action|action)\b[\s\S]*?(?:<\/(?:editor[_-]?action|code[_-]?action|action)>|$)/gi, '')
    .replace(/<\/?(?:editor[_-]?action|code[_-]?action|action|explanation|think)>/gi, '')

  const parts = text.split(/(```[\s\S]*?```)/g)
  for (let i = 0; i < parts.length; i += 2) {
    let segment = parts[i]
    segment = segment.replace(/#include\s*<([^>]+)>/g, '`#include <$1>`')
    segment = segment.replace(/(?<!`)(<[\w\d_.-]+\.h>)(?!`)/g, '`$1`')
    segment = segment.replace(/\b(vector|map|set|pair|unique_ptr|shared_ptr|array)<([^>]+)>/g, '`$1<$2>`')
    segment = segment.replace(/\s<(\s|\d)/g, ' &lt;$1').replace(/(\s|\d)>(\s|\d)/g, '$1&gt;$2')
    parts[i] = segment
  }
  return parts.join('')
}

/**
 * Cloud AI Markdown çıktısı: açık, koyu ve yüksek kontrast temalarda tam uyumlu.
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps): ReactElement {
  const sanitizedContent = useMemo(() => sanitizeMarkdownContent(content), [content])

  return (
    <div className="dret-markdown-container min-w-0 text-[12.5px] leading-relaxed text-ink [overflow-wrap:anywhere]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mb-1.5 mt-3 border-b border-hairline pb-1 text-[14px] font-semibold text-ink">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-1 mt-2.5 text-[13px] font-semibold text-ink">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1 mt-2 text-[12px] font-semibold text-ink">{children}</h3>
          ),
          p: ({ children }) => (
            <p className="mb-2 leading-relaxed text-ink-secondary last:mb-0">{children}</p>
          ),
          strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
          em: ({ children }) => <em className="italic text-ink-secondary">{children}</em>,
          ul: ({ children }) => (
            <ul className="mb-2 list-outside list-disc space-y-0.5 pl-4 text-[12px] text-ink-secondary">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2 list-outside list-decimal space-y-0.5 pl-4 text-[12px] text-ink-secondary">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 rounded-r border-l-2 border-accent bg-accent-soft px-3 py-1.5 text-[11.5px] italic text-ink-secondary">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-control border border-hairline">
              <table className="min-w-full text-left text-[11px]">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-hairline bg-chrome font-semibold text-ink">{children}</thead>
          ),
          tbody: ({ children }) => <tbody className="divide-y divide-hairline">{children}</tbody>,
          tr: ({ children }) => <tr className="hover:bg-hover">{children}</tr>,
          th: ({ children }) => <th className="px-2.5 py-1.5">{children}</th>,
          td: ({ children }) => <td className="px-2.5 py-1.5 text-ink-secondary">{children}</td>,
          hr: () => <hr className="my-3 border-hairline" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-2 hover:opacity-85"
            >
              {children}
            </a>
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '')
            const textContent = String(children).replace(/\n$/, '')
            const inline = !match && !textContent.includes('\n')

            if (inline) {
              return (
                <code
                  className="rounded-[4px] bg-hover px-1 py-px font-mono text-[11.5px] text-ink"
                  {...props}
                >
                  {children}
                </code>
              )
            }

            return <ChatCodeBlock language={match ? match[1] : 'cpp'} code={textContent} />
          }
        }}
      >
        {sanitizedContent}
      </ReactMarkdown>
    </div>
  )
}

const DIL_ADLARI: Record<string, string> = {
  cpp: 'C++',
  c: 'C',
  ino: 'Arduino',
  arduino: 'Arduino',
  json: 'JSON',
  python: 'Python',
  bash: 'Terminal',
  sh: 'Terminal'
}

function ChatCodeBlock({ language, code }: { language: string; code: string }): ReactElement {
  const t = useT()
  const [kopyalandi, setKopyalandi] = useState(false)

  const kopyala = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code)
      setKopyalandi(true)
      setTimeout(() => setKopyalandi(false), 2000)
    } catch {
      // Hata yok sayılır
    }
  }

  return (
    <div className="my-2.5 overflow-hidden rounded-panel border border-hairline bg-codeblock">
      <div className="flex items-center justify-between border-b border-hairline bg-chrome px-2.5 py-1 text-[11px] text-ink-muted">
        <span className="flex items-baseline gap-2 tabular-nums">
          <span className="font-medium text-ink-secondary">{DIL_ADLARI[language] ?? language}</span>
          {t('{n} satır', { n: code.split('\n').length })}
        </span>
        <button
          type="button"
          onClick={() => void kopyala()}
          className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
        >
          {kopyalandi ? (
            <>
              <Check className="h-3 w-3 text-status-ok" strokeWidth={2.4} />
              <span className="text-status-ok">{t('Kopyalandı')}</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" strokeWidth={1.75} />
              <span>{t('Kopyala')}</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-ink">{code}</pre>
    </div>
  )
}

export default MarkdownRenderer
