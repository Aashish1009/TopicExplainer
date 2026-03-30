import { useState, useCallback } from 'react'

export function useSession() {
  const [sessionId, setSessionId] = useState(null)
  const [inputType, setInputType] = useState(null)
  const [inputLabel, setInputLabel] = useState('')
  const [extractedText, setExtractedText] = useState('')
  const [explanationMarkdown, setExplanationMarkdown] = useState('')

  const clearSession = useCallback(() => {
    setSessionId(null)
    setInputType(null)
    setInputLabel('')
    setExtractedText('')
    setExplanationMarkdown('')
  }, [])

  return {
    sessionId, setSessionId,
    inputType, setInputType,
    inputLabel, setInputLabel,
    extractedText, setExtractedText,
    explanationMarkdown, setExplanationMarkdown,
    clearSession,
  }
}
