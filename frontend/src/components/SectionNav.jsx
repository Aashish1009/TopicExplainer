import React, { useState, useEffect, useRef } from 'react'
import { extractHeadings } from '../utils/markdownParser'

export default function SectionNav({ markdown, scrollContainerRef }) {
  const [headings, setHeadings] = useState([])
  const [activeSlug, setActiveSlug] = useState('')
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    setHeadings(extractHeadings(markdown))
  }, [markdown])

  useEffect(() => {
    const container = scrollContainerRef?.current
    if (!container) return

    function onScroll() {
      const { scrollTop, scrollHeight, clientHeight } = container
      const pct = scrollHeight - clientHeight > 0
        ? Math.round((scrollTop / (scrollHeight - clientHeight)) * 100)
        : 0
      setProgress(pct)

      // Determine active heading
      let found = ''
      for (const { slug } of headings) {
        const el = document.getElementById(slug)
        if (el) {
          const rect = el.getBoundingClientRect()
          const containerRect = container.getBoundingClientRect()
          if (rect.top - containerRect.top <= 80) {
            found = slug
          }
        }
      }
      if (found) setActiveSlug(found)
    }

    container.addEventListener('scroll', onScroll, { passive: true })
    return () => container.removeEventListener('scroll', onScroll)
  }, [headings, scrollContainerRef])

  function scrollTo(slug) {
    const el = document.getElementById(slug)
    const container = scrollContainerRef?.current
    if (el && container) {
      const containerRect = container.getBoundingClientRect()
      const elRect = el.getBoundingClientRect()
      container.scrollBy({ top: elRect.top - containerRect.top - 60, behavior: 'smooth' })
    }
  }

  if (!headings.length) return null

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Progress bar */}
      <div className="h-1 bg-[#2a3050] flex-shrink-0">
        <div
          className="h-full bg-amber-500 transition-all duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="px-4 py-3 border-b border-[#2a3050] flex-shrink-0">
        <p className="text-xs text-slate-500 uppercase tracking-widest font-medium">Contents</p>
        <p className="text-xs text-slate-600 mt-0.5">{progress}% read</p>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {headings.map(({ text, slug }) => {
          const isActive = activeSlug === slug
          // Shorten display text
          const display = text.replace(/^[📖🗺️📚]+\s*/, '').replace(/^SECTION \d+:\s*/i, '')
          return (
            <button
              key={slug}
              onClick={() => scrollTo(slug)}
              title={text}
              className={`w-full text-left px-4 py-2 text-xs transition-colors leading-snug ${
                isActive
                  ? 'text-amber-400 bg-amber-400/10 border-r-2 border-amber-400'
                  : 'text-slate-500 hover:text-slate-300 hover:bg-white/[0.03]'
              }`}
            >
              {display}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
