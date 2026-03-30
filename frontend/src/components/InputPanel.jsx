import React, { useState, useRef } from 'react'
import API_BASE from '../utils/apiBase'

const TABS = ['PDF Upload', 'Topic', 'URL']

const TOPIC_CHIPS = [
  'Transformer Architecture',
  'CRISPR Gene Editing',
  'Reinforcement Learning',
  'Black Holes',
]

export default function InputPanel({ onSubmit }) {
  const [activeTab, setActiveTab] = useState(0)
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfMeta, setPdfMeta] = useState(null)
  const [pdfError, setPdfError] = useState(null)
  const [topic, setTopic] = useState('')
  const [url, setUrl] = useState('')
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef(null)

  const canSubmit =
    !submitting &&
    ((activeTab === 0 && pdfMeta) ||
      (activeTab === 1 && topic.trim()) ||
      (activeTab === 2 && url.trim()))

  async function handlePdfFile(file) {
    if (!file) return
    if (file.size > 20 * 1024 * 1024) {
      setPdfError('File exceeds 20 MB limit.')
      return
    }
    setPdfError(null)
    setPdfFile(file)
    setPdfMeta(null)
    setUploading(true)

    const formData = new FormData()
    formData.append('pdf', file)

    try {
      const res = await fetch(`${API_BASE}/api/parse-pdf`, { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setPdfMeta(data)
    } catch (err) {
      setPdfError(err.message)
      setPdfFile(null)
    } finally {
      setUploading(false)
    }
  }

  function handleDrop(e) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handlePdfFile(file)
  }

  async function handleSubmit() {
    if (!canSubmit) return
    setSubmitting(true)

    if (activeTab === 0) {
      onSubmit({ inputType: 'pdf', content: pdfMeta.text, label: pdfFile.name })
    } else if (activeTab === 1) {
      onSubmit({ inputType: 'topic', content: topic.trim(), label: topic.trim() })
    } else {
      onSubmit({ inputType: 'url', content: url.trim(), label: url.trim() })
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">
          <span className="text-amber-400">Research</span> Explainer
        </h1>
        <p className="text-slate-400">Upload a paper, enter a topic, or paste a URL — get an exhaustive explanation instantly.</p>
      </div>

      {/* Card */}
      <div className="bg-[#1a1f2e] border border-[#2a3050] rounded-2xl overflow-hidden shadow-2xl">
        {/* Tabs */}
        <div className="flex border-b border-[#2a3050]">
          {TABS.map((tab, i) => (
            <button
              key={tab}
              onClick={() => setActiveTab(i)}
              className={`flex-1 py-3.5 text-sm font-medium transition-colors ${
                activeTab === i
                  ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-400/5'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-6 space-y-5">
          {/* PDF Tab */}
          {activeTab === 0 && (
            <div>
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                  dragging
                    ? 'border-amber-400 bg-amber-400/5'
                    : 'border-[#2a3050] hover:border-amber-400/50 hover:bg-white/[0.02]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => handlePdfFile(e.target.files[0])}
                />
                {uploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <svg className="w-8 h-8 text-amber-400 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <p className="text-slate-400 text-sm">Parsing PDF...</p>
                  </div>
                ) : pdfMeta ? (
                  <div className="flex flex-col items-center gap-2">
                    <svg className="w-8 h-8 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                    </svg>
                    <p className="text-white font-medium">{pdfFile?.name}</p>
                    <p className="text-slate-400 text-xs">
                      {pdfMeta.pageCount} pages · {pdfMeta.wordCount?.toLocaleString()} words
                    </p>
                    <p className="text-slate-500 text-xs">Click to replace</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <svg className="w-8 h-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="text-slate-300">Drop PDF here or <span className="text-amber-400">browse</span></p>
                    <p className="text-slate-500 text-xs">Max 20 MB</p>
                  </div>
                )}
              </div>
              {pdfError && <p className="mt-2 text-red-400 text-sm">{pdfError}</p>}
            </div>
          )}

          {/* Topic Tab */}
          {activeTab === 1 && (
            <div className="space-y-3">
              <textarea
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Enter a topic, concept, or question to explore..."
                rows={4}
                className="w-full bg-[#0f1117] border border-[#2a3050] rounded-lg px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-amber-400/60 resize-none text-sm"
              />
              <div className="flex flex-wrap gap-2">
                {TOPIC_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    onClick={() => setTopic(chip)}
                    className="text-xs px-3 py-1.5 rounded-full bg-[#0f1117] border border-[#2a3050] text-slate-400 hover:text-amber-400 hover:border-amber-400/50 transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* URL Tab */}
          {activeTab === 2 && (
            <div>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/research-paper"
                className="w-full bg-[#0f1117] border border-[#2a3050] rounded-lg px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-amber-400/60 text-sm"
              />
              <p className="mt-2 text-slate-500 text-xs">Content will be fetched server-side. Works best with text-heavy pages.</p>
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={`w-full py-3.5 rounded-xl font-semibold text-sm transition-all ${
              canSubmit
                ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-lg shadow-amber-500/20 hover:shadow-amber-400/30'
                : 'bg-slate-700 text-slate-500 cursor-not-allowed'
            }`}
          >
            {submitting
              ? 'Generating...'
              : activeTab === 0
              ? 'Analyze Paper'
              : activeTab === 1
              ? 'Generate Explanation'
              : 'Fetch & Explain'}
          </button>
        </div>
      </div>
    </div>
  )
}
