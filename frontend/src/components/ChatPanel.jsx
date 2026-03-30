import React, { useState, useRef, useEffect } from 'react'

const SUGGESTED_QUESTIONS = [
  'Can you explain Section 3 in simpler terms?',
  'What are the main limitations?',
  'Give me a concrete example of how this works',
  'What should I read next to go deeper?',
  'Quiz me on this topic',
]

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)

  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <button
      onClick={copy}
      className="text-slate-600 hover:text-slate-400 transition-colors p-1 rounded"
      title="Copy"
    >
      {copied ? (
        <svg className="w-3.5 h-3.5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      )}
    </button>
  )
}

export default function ChatPanel({ messages, isStreaming, sessionExpired, onSend, onRestart }) {
  const [input, setInput] = useState('')
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  function submit() {
    const msg = input.trim()
    if (!msg || isStreaming || sessionExpired) return
    onSend(msg)
    setInput('')
  }

  function handleSuggestion(q) {
    if (isStreaming || sessionExpired) return
    onSend(q)
  }

  return (
    <div className="h-full flex flex-col bg-[#13161f] border-l border-[#2a3050]">
      {/* Header */}
      <div className="flex-shrink-0 px-4 py-3 border-b border-[#2a3050]">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Ask about this paper</h2>
          <div className={`text-xs px-2 py-0.5 rounded-full ${
            sessionExpired
              ? 'bg-red-500/15 text-red-400'
              : 'bg-green-500/15 text-green-400'
          }`}>
            {sessionExpired ? 'Expired' : 'Active'}
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">Powered by Groq · RAG over your document</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* Session expired banner */}
        {sessionExpired && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-center">
            <p className="text-red-400 text-xs mb-2">Your session has expired (2 hour limit).</p>
            <button
              onClick={onRestart}
              className="text-xs bg-red-500/20 hover:bg-red-500/30 text-red-400 px-3 py-1.5 rounded-lg transition-colors"
            >
              Re-upload document
            </button>
          </div>
        )}

        {/* Suggested questions */}
        {messages.length === 0 && !sessionExpired && (
          <div className="space-y-2">
            <p className="text-xs text-slate-500 mb-3">Suggested questions:</p>
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => handleSuggestion(q)}
                className="w-full text-left text-xs text-slate-400 bg-[#1a1f2e] border border-[#2a3050] rounded-lg px-3 py-2.5 hover:border-amber-500/40 hover:text-slate-300 transition-all"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Chat messages */}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-amber-500/15 text-amber-100 border border-amber-500/20'
                  : msg.error
                  ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                  : 'bg-[#1a1f2e] text-slate-300 border border-[#2a3050]'
              }`}
            >
              {msg.role === 'assistant' && !msg.error && (
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-amber-400/70 font-medium">📚 Source</span>
                  {!msg.streaming && <CopyButton text={msg.content} />}
                </div>
              )}
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.streaming && <span className="cursor-blink" />}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {isStreaming && messages[messages.length - 1]?.role !== 'assistant' && (
          <div className="flex justify-start">
            <div className="bg-[#1a1f2e] border border-[#2a3050] rounded-xl px-4 py-3">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex-shrink-0 px-4 py-3 border-t border-[#2a3050]">
        <div className="flex gap-2 items-end">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={sessionExpired ? 'Session expired' : 'Ask a question... (Enter to send)'}
            disabled={sessionExpired || isStreaming}
            rows={1}
            className="flex-1 bg-[#0f1117] border border-[#2a3050] rounded-xl px-3 py-2.5 text-white text-sm placeholder-slate-600 focus:outline-none focus:border-amber-400/60 resize-none disabled:opacity-40"
            style={{ maxHeight: '100px' }}
          />
          <button
            onClick={submit}
            disabled={!input.trim() || isStreaming || sessionExpired}
            className="flex-shrink-0 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-500 text-black p-2.5 rounded-xl transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        <p className="text-xs text-slate-600 mt-1.5 text-center">Shift+Enter for newline</p>
      </div>
    </div>
  )
}
