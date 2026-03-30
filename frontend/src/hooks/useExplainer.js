import { useState, useCallback, useRef } from 'react'
import API_BASE from '../utils/apiBase'

export function useExplainer({ onChunk, onDone, onSessionId }) {
  const [status, setStatus] = useState('idle') // idle | loading | streaming | done | error
  const [error, setError] = useState(null)
  const abortRef = useRef(null)

  const explain = useCallback(async ({ inputType, content }) => {
    setStatus('loading')
    setError(null)
    console.log('[explain] starting request', { inputType, contentLength: content?.length })

    try {
      const response = await fetch(`${API_BASE}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inputType, content }),
      })

      console.log('[explain] response status', response.status)

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Request failed')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let chunkCount = 0
      setStatus('streaming')
      console.log('[explain] SSE stream started')

      while (true) {
        const { done, value } = await reader.read()
        if (done) { console.log('[explain] stream ended, total chunks:', chunkCount); break }

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const payload = JSON.parse(line.slice(6))
            if (payload.sessionId) {
              console.log('[explain] got sessionId:', payload.sessionId)
              onSessionId?.(payload.sessionId)
            } else if (payload.chunk) {
              chunkCount++
              if (chunkCount <= 3) console.log('[explain] chunk #' + chunkCount + ':', payload.chunk.slice(0, 50))
              onChunk?.(payload.chunk)
            } else if (payload.done) {
              console.log('[explain] done event received')
              setStatus('done')
              onDone?.()
            } else if (payload.error) {
              throw new Error(payload.error)
            }
          } catch (parseErr) {
            if (parseErr.message !== 'Unexpected end of JSON input') {
              console.error('[explain] parse error:', parseErr.message)
              throw parseErr
            }
          }
        }
      }
    } catch (err) {
      console.error('[explain] error:', err.message)
      setError(err.message)
      setStatus('error')
    }
  }, [onChunk, onDone, onSessionId])

  const reset = useCallback(() => {
    setStatus('idle')
    setError(null)
  }, [])

  return { status, error, explain, reset }
}
