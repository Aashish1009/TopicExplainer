import React, { forwardRef, memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/cjs/styles/prism'
import { slugify } from '../utils/markdownParser'
import ResourceCard from './ResourceCard'

function OverviewSnapshotBullets({ items }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-4">
      {items.map((item, i) => (
        <div
          key={i}
          className="fade-in-up bg-[#1a1f2e] border border-[#2a3050] rounded-lg px-4 py-3 hover:border-amber-500/40 hover:shadow-lg hover:shadow-amber-500/5 transition-all"
        >
          <p className="text-sm text-slate-300 leading-relaxed">{item}</p>
        </div>
      ))}
    </div>
  )
}

function ResourceSection({ children }) {
  // Parse resource links from children text
  const text = extractText(children)
  const lines = text.split('\n').filter((l) => l.trim())
  const cards = []

  for (const line of lines) {
    const match = line.match(/\[([^\]]+)\]\(([^)]+)\)/)
    if (match) {
      const title = match[1]
      const url = match[2]
      const after = line.slice(line.indexOf(match[0]) + match[0].length)
      const description = after.replace(/^[\s:—–\-]+/, '').trim()
      cards.push({ title, url, description })
    }
  }

  if (cards.length === 0) return <div>{children}</div>

  return (
    <div className="grid gap-2 my-4">
      {cards.map((c, i) => (
        <ResourceCard key={i} {...c} />
      ))}
    </div>
  )
}

function extractText(children) {
  if (typeof children === 'string') return children
  if (Array.isArray(children)) return children.map(extractText).join('')
  if (children?.props?.children) return extractText(children.props.children)
  return ''
}

const components = {
  h2({ children }) {
    const text = extractText(children)
    const slug = slugify(text)
    const isOverview = text.includes('OVERVIEW')
    const isResources = text.includes('RESOURCES')

    return (
      <h2
        id={slug}
        className="text-xl font-semibold text-white mt-10 mb-4 pb-2 border-b border-amber-500/30 flex items-center gap-2 scroll-mt-6"
        data-section-type={isOverview ? 'overview' : isResources ? 'resources' : 'section'}
      >
        {children}
      </h2>
    )
  },

  h3({ children }) {
    return (
      <h3 className="text-base font-semibold text-slate-200 mt-6 mb-2">
        {children}
      </h3>
    )
  },

  code({ node, inline, className, children, ...props }) {
    const match = /language-(\w+)/.exec(className || '')
    const lang = match?.[1]

    if (!inline && (lang === 'diagram' || lang === 'ascii')) {
      return (
        <div className="my-4 rounded-lg bg-[#0d0f1a] border border-[#2a3050] overflow-x-auto">
          <pre className="p-4 font-mono text-sm text-slate-300 whitespace-pre leading-relaxed">
            {String(children).replace(/\n$/, '')}
          </pre>
        </div>
      )
    }

    if (!inline && lang) {
      return (
        <div className="my-4 rounded-lg overflow-hidden border border-[#2a3050]">
          <div className="flex items-center justify-between bg-[#1a1f2e] px-4 py-1.5">
            <span className="text-xs text-slate-500 font-mono">{lang}</span>
          </div>
          <SyntaxHighlighter
            style={vscDarkPlus}
            language={lang}
            PreTag="div"
            customStyle={{ margin: 0, borderRadius: 0, fontSize: '0.8rem' }}
            {...props}
          >
            {String(children).replace(/\n$/, '')}
          </SyntaxHighlighter>
        </div>
      )
    }

    if (!inline) {
      return (
        <div className="my-4 rounded-lg overflow-hidden border border-[#2a3050]">
          <SyntaxHighlighter
            style={vscDarkPlus}
            PreTag="div"
            customStyle={{ margin: 0, borderRadius: 0, fontSize: '0.8rem' }}
          >
            {String(children).replace(/\n$/, '')}
          </SyntaxHighlighter>
        </div>
      )
    }

    return (
      <code className="bg-amber-500/10 text-amber-300 px-1.5 py-0.5 rounded text-[0.85em] font-mono" {...props}>
        {children}
      </code>
    )
  },

  blockquote({ children }) {
    return (
      <div className="my-4 border-l-4 border-blue-500 bg-blue-500/5 rounded-r-lg px-4 py-3">
        <div className="text-slate-300 text-sm leading-relaxed">{children}</div>
      </div>
    )
  },

  table({ children }) {
    return (
      <div className="my-4 overflow-x-auto rounded-lg border border-[#2a3050]">
        <table className="w-full text-sm">{children}</table>
      </div>
    )
  },

  thead({ children }) {
    return <thead className="bg-[#1a1f2e] sticky top-0">{children}</thead>
  },

  th({ children }) {
    return (
      <th className="px-4 py-2.5 text-left text-xs font-semibold text-amber-400 uppercase tracking-wider border-b border-[#2a3050]">
        {children}
      </th>
    )
  },

  td({ children }) {
    return (
      <td className="px-4 py-2.5 text-slate-300 text-sm border-b border-[#2a3050]/50">
        {children}
      </td>
    )
  },

  tr({ children, ...props }) {
    return (
      <tr className="even:bg-white/[0.02] hover:bg-white/[0.04] transition-colors" {...props}>
        {children}
      </tr>
    )
  },

  a({ children, href }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-400 hover:text-blue-300 underline underline-offset-2 inline-flex items-center gap-0.5"
      >
        {children}
        <svg className="w-3 h-3 flex-shrink-0 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
        </svg>
      </a>
    )
  },

  ul({ children }) {
    return <ul className="my-3 space-y-1.5 pl-5">{children}</ul>
  },

  ol({ children }) {
    return <ol className="my-3 space-y-1.5 pl-5 list-decimal">{children}</ol>
  },

  li({ children }) {
    return (
      <li className="text-slate-300 text-sm leading-relaxed list-disc marker:text-amber-500">
        {children}
      </li>
    )
  },

  p({ children }) {
    return <p className="text-slate-300 text-sm leading-relaxed my-3">{children}</p>
  },

  hr() {
    return <hr className="my-6 border-[#2a3050]" />
  },

  strong({ children }) {
    return <strong className="text-white font-semibold">{children}</strong>
  },
}

const ExplanationView = forwardRef(function ExplanationView({ markdown, isStreaming }, ref) {
  return (
    <div ref={ref} className="h-full overflow-y-auto">
      <div className="max-w-[720px] mx-auto px-6 py-8 pb-20">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={components}
        >
          {markdown}
        </ReactMarkdown>
        {isStreaming && <span className="cursor-blink" />}
      </div>
    </div>
  )
})

export default memo(ExplanationView)
