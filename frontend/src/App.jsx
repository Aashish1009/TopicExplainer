import React, { useState, useRef, useCallback } from 'react'
import InputPanel from './components/InputPanel'
import LoadingState from './components/LoadingState'
import ExplanationView from './components/ExplanationView'
import SectionNav from './components/SectionNav'
import ChatPanel from './components/ChatPanel'
import { useSession } from './hooks/useSession'
import { useExplainer } from './hooks/useExplainer'
import { useChat } from './hooks/useChat'

// Phase: 'input' | 'loading' | 'result'

export default function App() {
  const [phase, setPhase] = useState('input')
  const [chatOpen, setChatOpen] = useState(false)

  const session = useSession()
  const explanationRef = useRef(null)
  const firstChunkRef = useRef(false)

  const { setExplanationMarkdown } = session
  const chunkBufferRef = useRef('')
  const flushTimerRef = useRef(null)

  const handleChunk = useCallback((chunk) => {
    // Switch to result on first chunk so user sees content immediately
    if (!firstChunkRef.current) {
      firstChunkRef.current = true
      setPhase('result')
    }

    // Buffer chunks and flush to state every 80ms to avoid re-parsing
    // markdown on every tiny token (would cause severe lag)
    chunkBufferRef.current += chunk
    if (!flushTimerRef.current) {
      flushTimerRef.current = setTimeout(() => {
        const buffered = chunkBufferRef.current
        chunkBufferRef.current = ''
        flushTimerRef.current = null
        setExplanationMarkdown((prev) => prev + buffered)
      }, 80)
    }
  }, [setExplanationMarkdown])

  const handleDone = useCallback(() => {
    setPhase('result')
  }, [])

  const handleSessionId = useCallback((id) => {
    session.setSessionId(id)
  }, [session])

  const explainer = useExplainer({
    onChunk: handleChunk,
    onDone: handleDone,
    onSessionId: handleSessionId,
  })

  const chat = useChat({ sessionId: session.sessionId })

  async function handleSubmit({ inputType, content, label }) {
    session.clearSession()
    session.setInputType(inputType)
    session.setInputLabel(label)
    session.setExtractedText(content)
    chat.clearMessages()
    explainer.reset()
    firstChunkRef.current = false
    chunkBufferRef.current = ''
    if (flushTimerRef.current) { clearTimeout(flushTimerRef.current); flushTimerRef.current = null }
    setPhase('loading')

    await explainer.explain({ inputType, content })
  }

  function handleRestart() {
    session.clearSession()
    chat.clearMessages()
    explainer.reset()
    firstChunkRef.current = false
    chunkBufferRef.current = ''
    if (flushTimerRef.current) { clearTimeout(flushTimerRef.current); flushTimerRef.current = null }
    setPhase('input')
    setChatOpen(false)
  }

  // INPUT phase
  if (phase === 'input') {
    return (
      <div className="h-full flex items-center justify-center px-4 py-12 overflow-y-auto">
        <InputPanel onSubmit={handleSubmit} />
      </div>
    )
  }

  // LOADING phase — shown briefly before first chunk arrives
  if (phase === 'loading') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-b border-[#2a3050]">
          <span className="text-amber-400 font-semibold text-sm">Research Explainer</span>
          <span className="text-xs text-slate-500 truncate max-w-xs">{session.inputLabel}</span>
        </div>
        <div className="flex-1 overflow-hidden">
          <LoadingState charCount={session.explanationMarkdown.length} />
        </div>
      </div>
    )
  }

  // RESULT phase — three-column layout, content streams in live
  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex-shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-[#2a3050] bg-[#0f1117] z-10">
        <button
          onClick={handleRestart}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          New
        </button>

        <span className="text-xs text-slate-500 truncate max-w-xs hidden sm:block">{session.inputLabel}</span>

        {/* Mobile chat toggle */}
        <button
          onClick={() => setChatOpen((v) => !v)}
          className="lg:hidden text-slate-400 hover:text-amber-400 transition-colors text-sm flex items-center gap-1.5"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          Chat
        </button>
      </div>

      {/* Main content area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left nav */}
        <aside className="hidden md:flex w-[220px] flex-shrink-0 border-r border-[#2a3050] flex-col overflow-hidden">
          <SectionNav markdown={session.explanationMarkdown} scrollContainerRef={explanationRef} />
        </aside>

        {/* Center — explanation streams in live */}
        <main className="flex-1 overflow-hidden">
          <ExplanationView
            ref={explanationRef}
            markdown={session.explanationMarkdown}
            isStreaming={explainer.status === 'streaming'}
          />
        </main>

        {/* Right chat */}
        <aside className="hidden lg:flex w-[380px] flex-shrink-0 flex-col overflow-hidden">
          <ChatPanel
            messages={chat.messages}
            isStreaming={chat.isStreaming}
            sessionExpired={chat.sessionExpired}
            onSend={chat.sendMessage}
            onRestart={handleRestart}
          />
        </aside>

        {/* Mobile chat drawer */}
        {chatOpen && (
          <div className="lg:hidden absolute inset-0 z-20 flex flex-col bg-[#13161f]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#2a3050]">
              <span className="text-sm font-semibold text-white">Chat</span>
              <button onClick={() => setChatOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <ChatPanel
                messages={chat.messages}
                isStreaming={chat.isStreaming}
                sessionExpired={chat.sessionExpired}
                onSend={chat.sendMessage}
                onRestart={handleRestart}
              />
            </div>
          </div>
        )}
      </div>

      {/* Error banner */}
      {explainer.error && (
        <div className="flex-shrink-0 bg-red-500/10 border-t border-red-500/30 px-4 py-2 flex items-center justify-between">
          <p className="text-red-400 text-xs">{explainer.error}</p>
          <button onClick={handleRestart} className="text-xs text-red-400 underline ml-4">Try again</button>
        </div>
      )}
    </div>
  )
}
