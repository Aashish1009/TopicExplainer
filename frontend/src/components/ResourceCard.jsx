import React from 'react'

const CATEGORY_COLORS = {
  Primary: 'bg-amber-500/20 text-amber-400',
  Blog: 'bg-blue-500/20 text-blue-400',
  Video: 'bg-red-500/20 text-red-400',
  Code: 'bg-green-500/20 text-green-400',
  Course: 'bg-purple-500/20 text-purple-400',
  Paper: 'bg-cyan-500/20 text-cyan-400',
}

function guessCategory(url, title) {
  if (!url) return 'Primary'
  if (url.includes('github') || url.includes('colab') || url.includes('kaggle')) return 'Code'
  if (url.includes('youtube') || url.includes('youtu.be') || url.includes('vimeo')) return 'Video'
  if (url.includes('coursera') || url.includes('udemy') || url.includes('edx') || url.includes('fast.ai')) return 'Course'
  if (url.includes('arxiv') || url.includes('paper') || url.includes('.pdf')) return 'Paper'
  if (url.includes('blog') || url.includes('medium') || url.includes('towardsdatascience')) return 'Blog'
  return 'Primary'
}

export default function ResourceCard({ title, url, description }) {
  const category = guessCategory(url, title)
  const colorClass = CATEGORY_COLORS[category] || CATEGORY_COLORS.Primary
  const initial = (title || '?')[0].toUpperCase()

  const displayUrl = url ? url.replace(/^https?:\/\//, '').slice(0, 50) + (url.length > 53 ? '…' : '') : ''

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block bg-[#1a1f2e] border border-[#2a3050] rounded-lg p-3 hover:border-amber-500/50 hover:-translate-y-0.5 transition-all duration-200"
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 rounded bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold text-sm">
          {initial}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-white text-sm leading-tight group-hover:text-amber-400 transition-colors">
              {title}
            </span>
            <span className={`flex-shrink-0 text-xs px-1.5 py-0.5 rounded ${colorClass}`}>
              {category}
            </span>
          </div>
          {displayUrl && (
            <p className="text-xs text-slate-500 truncate mb-1">{displayUrl}</p>
          )}
          {description && (
            <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
          )}
        </div>
        <svg className="flex-shrink-0 w-3.5 h-3.5 text-slate-600 group-hover:text-amber-500 transition-colors mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
        </svg>
      </div>
    </a>
  )
}
