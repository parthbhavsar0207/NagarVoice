import { useEffect, useRef, useState } from 'react'

export type SpeechField = 'issue' | 'location'
export type SpeechLanguage = 'en-IN' | 'hi-IN'
export type SpeechActivity = {
  field: SpeechField
  phase: 'starting' | 'listening' | 'stopping'
}

interface BrowserRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  onresult: ((event: { resultIndex: number; results: SpeechRecognitionResultList }) => void) | null
  start(): void
  stop(): void
  abort(): void
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition
  webkitSpeechRecognition?: new () => BrowserRecognition
}

type SpeechNotice = {
  message: string
  tone: 'neutral' | 'error' | 'success'
}

const noWords = 'No words came through. Try speaking again or type instead.'

function errorMessage(error: string) {
  switch (error) {
    case 'not-allowed':
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Microphone access was blocked. Allow the microphone in this site’s permissions, then try again. You can also type instead.'
    case 'service-not-allowed':
      return 'This browser blocked its dictation service. Try another browser or type instead.'
    case 'audio-capture':
      return 'The browser could not use your microphone. Check that it’s connected and available, or type instead.'
    case 'language-not-supported':
      return 'Dictation is unavailable in the selected language. Choose another speech language or type instead.'
    case 'network':
      return 'The dictation service could not connect. Check your internet connection and try again, or type instead.'
    case 'no-speech':
      return noWords
    default:
      return 'Dictation stopped unexpectedly. Try again or type instead.'
  }
}

function abortRecognition(recognition: BrowserRecognition | null) {
  try {
    recognition?.abort()
  } catch {
    // A browser may have already ended the session.
  }
}

export function useSpeechRecognition(onTranscript: (field: SpeechField, text: string) => void) {
  const session = useRef<BrowserRecognition | null>(null)
  const [activity, setActivity] = useState<SpeechActivity | null>(null)
  const [notice, setNotice] = useState<SpeechNotice | null>(null)
  const browser = window as SpeechWindow
  const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
  const unavailable = !window.isSecureContext
    ? 'Dictation needs HTTPS or localhost. You can still type your report here.'
    : !Recognition
      ? 'This browser does not support dictation. You can still type your report.'
      : ''

  useEffect(() => {
    return () => {
      const current = session.current
      session.current = null
      abortRecognition(current)
    }
  }, [])

  function resetSpeech() {
    const current = session.current
    session.current = null
    abortRecognition(current)
    setActivity(null)
    setNotice(null)
  }

  function cancelSpeech() {
    resetSpeech()
    setNotice({ message: 'Dictation canceled. Any text already added is still in the field.', tone: 'neutral' })
  }

  function toggleSpeech(field: SpeechField, language: SpeechLanguage) {
    if (!Recognition || unavailable) return

    const current = session.current
    if (current && activity?.field === field) {
      if (activity.phase !== 'listening') {
        cancelSpeech()
        return
      }
      setActivity({ field, phase: 'stopping' })
      try {
        current.stop()
      } catch {
        resetSpeech()
        setNotice({ message: errorMessage(''), tone: 'error' })
      }
      return
    }

    resetSpeech()

    try {
      const recognition = new Recognition()
      let receivedWords = false
      recognition.lang = language
      recognition.continuous = false
      recognition.interimResults = false

      function finish(feedback: SpeechNotice) {
        if (session.current !== recognition) return
        session.current = null
        setActivity(null)
        setNotice(feedback)
      }

      recognition.onstart = () => {
        if (session.current === recognition) setActivity({ field, phase: 'listening' })
      }
      recognition.onresult = ({ resultIndex, results }) => {
        if (session.current !== recognition) return
        const phrases: string[] = []
        for (let index = resultIndex; index < results.length; index++) {
          const result = results[index]
          const text = result.isFinal ? result[0]?.transcript.trim() : ''
          if (text) phrases.push(text)
        }
        if (phrases.length) {
          receivedWords = true
          onTranscript(field, phrases.join(' '))
        }
      }
      recognition.onerror = ({ error }) => finish({ message: errorMessage(error), tone: 'error' })
      recognition.onend = () => finish(receivedWords
        ? { message: `Dictation added to the ${field}. Check the text before continuing.`, tone: 'success' }
        : { message: noWords, tone: 'error' })

      session.current = recognition
      setActivity({ field, phase: 'starting' })
      recognition.start()
    } catch (error) {
      resetSpeech()
      setNotice({ message: errorMessage(error instanceof Error ? error.name : ''), tone: 'error' })
    }
  }

  let status = unavailable || notice?.message || ''
  if (activity?.phase === 'starting') status = 'Starting the microphone. Allow access if your browser asks.'
  if (activity?.phase === 'listening') status = `Listening for the ${activity.field}. Select Stop when you’re done.`
  if (activity?.phase === 'stopping') status = `Finishing dictation for the ${activity.field}. Wait for the text or select Cancel.`

  return { activity, unavailable, status, tone: notice?.tone ?? 'neutral', resetSpeech, cancelSpeech, toggleSpeech }
}
