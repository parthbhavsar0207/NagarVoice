import { useEffect, useRef, useState } from 'react'
import { transcriptionService } from './services/transcription/transcriptionService.ts'
import type { ProviderSummary } from './services/transcription/transcriptionService.ts'
import {
  TranscriptionProviderError,
  type TranscriptionProviderId,
  type TranscriptionResult,
} from './services/transcription/types.ts'

export type SpeechField = 'issue' | 'location' | 'clarification' | 'note'
export type SpeechLanguage = string
export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported'
export type VoicePhase =
  | 'idle'
  | 'requesting-permission'
  | 'recording'
  | 'processing'
  | 'ready'
  | 'error'

export type SpeechActivity = {
  field: SpeechField
  phase: 'starting' | 'listening' | 'stopping' | 'processing'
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
  AudioContext?: typeof AudioContext
  webkitAudioContext?: typeof AudioContext
}

type SpeechNotice = {
  message: string
  tone: 'neutral' | 'error' | 'success'
}

type CapturedAudioPayload = {
  field: SpeechField
  audio: Blob
  mimeType: string
  durationMs: number
  languageCode: string
  liveTranscriptHint: string
  confidenceHint: number | null
}

const WAVEFORM_BAR_COUNT = 24
export const IDLE_WAVEFORM = [
  12, 18, 28, 40, 48, 34, 52, 30, 46, 38, 50, 28, 44, 54, 34, 22, 16, 28, 48, 40, 52, 34, 24, 14,
]

const noWords = 'No words came through. Click Retry Recording to try again, or type directly.'

function errorMessage(error: string) {
  switch (error) {
    case 'not-allowed':
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'Microphone access was blocked. Allow microphone permission in your browser site settings, then click Retry.'
    case 'service-not-allowed':
      return 'This browser blocked its dictation service. Try Chrome/Edge or type directly.'
    case 'audio-capture':
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No working microphone device was detected. Connect a mic and retry, or type instead.'
    case 'language-not-supported':
      return 'Your browser speech engine does not support this regional locale directly. Switch to Hindi or English (India) for voice capture, or type directly.'
    case 'network':
      return 'Speech service connection dropped. Check your network and retry, or type instead.'
    case 'no-speech':
      return noWords
    default:
      return 'Voice recording stopped unexpectedly. Click Retry or type directly.'
  }
}

function abortRecognition(recognition: BrowserRecognition | null) {
  try {
    recognition?.abort()
  } catch {
    // Browser may already have terminated recognition.
  }
}

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm'
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
  for (const type of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type)) {
      return type
    }
  }
  return ''
}

export function useSpeechRecognition(
  onTranscript: (field: SpeechField, text: string, result?: TranscriptionResult) => void,
) {
  const sessionIdRef = useRef(0)
  const recognitionRef = useRef<BrowserRecognition | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const animFrameRef = useRef<number | null>(null)
  const timerIntervalRef = useRef<number | null>(null)
  const startedAtRef = useRef<number>(0)
  const chunksRef = useRef<BlobPart[]>([])
  const capturedPhrasesRef = useRef<string[]>([])
  const confidenceSamplesRef = useRef<number[]>([])
  const interimRef = useRef<string>('')
  const activeFieldRef = useRef<SpeechField | null>(null)
  const activeLangRef = useRef<string>('en-IN')
  const lastCaptureRef = useRef<CapturedAudioPayload | null>(null)

  const [phase, setPhase] = useState<VoicePhase>('idle')
  const [activity, setActivity] = useState<SpeechActivity | null>(null)
  const [notice, setNotice] = useState<SpeechNotice | null>(null)
  const [interimText, setInterimText] = useState('')
  const [durationMs, setDurationMs] = useState(0)
  const [waveform, setWaveform] = useState<number[]>(IDLE_WAVEFORM)
  const [permissionState, setPermissionState] = useState<MicPermissionState>('prompt')
  const [providers, setProviders] = useState<ProviderSummary[]>(() =>
    transcriptionService.listProviders(),
  )
  const [activeProviderId, setActiveProviderIdState] = useState<TranscriptionProviderId>(() =>
    transcriptionService.getActiveProviderId(),
  )
  const [lastTranscription, setLastTranscription] = useState<TranscriptionResult | null>(null)

  const browser = window as SpeechWindow
  const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
  const hasMediaDevices =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  const unavailable = !window.isSecureContext
    ? 'Microphone recording needs HTTPS or localhost. You can still type your report here.'
    : !hasMediaDevices && !Recognition
      ? 'This browser does not support voice capture. You can still type your report.'
      : ''

  function stopHardwareStreams() {
    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // Ignore track stop failure
        }
      })
      mediaStreamRef.current = null
    }
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close()
      } catch {
        // Ignore AudioContext close error
      }
      audioContextRef.current = null
    }
    setWaveform(IDLE_WAVEFORM)
  }

  useEffect(() => {
    let statusObj: PermissionStatus | null = null
    let cancelled = false

    async function checkPermission() {
      if (!window.isSecureContext || (!hasMediaDevices && !Recognition)) {
        setPermissionState('unsupported')
        return
      }
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        try {
          statusObj = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          })
          if (!cancelled) {
            setPermissionState(statusObj.state as MicPermissionState)
          }
          statusObj.onchange = () => {
            if (!cancelled && statusObj) {
              setPermissionState(statusObj.state as MicPermissionState)
            }
          }
        } catch {
          // Permissions API not supported for microphone in some browsers
        }
      }
    }

    void checkPermission()
    setProviders(transcriptionService.listProviders())

    return () => {
      cancelled = true
      if (statusObj) statusObj.onchange = null
      sessionIdRef.current += 1
      abortRecognition(recognitionRef.current)
      recognitionRef.current = null
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop()
        }
      } catch {
        // Ignore unmount stop error
      }
      mediaRecorderRef.current = null
      stopHardwareStreams()
    }
  }, [])

  function selectProvider(id: TranscriptionProviderId): { ok: boolean; message: string } {
    try {
      const summary = transcriptionService.setActiveProvider(id)
      setActiveProviderIdState(summary.id)
      setProviders(transcriptionService.listProviders())
      return { ok: true, message: `Active transcription provider: ${summary.name}` }
    } catch (error) {
      const msg =
        error instanceof TranscriptionProviderError
          ? error.message
          : 'Selected transcription provider cannot be activated.'
      setNotice({ message: msg, tone: 'error' })
      return { ok: false, message: msg }
    }
  }

  function resetSpeech() {
    sessionIdRef.current += 1
    const rec = recognitionRef.current
    recognitionRef.current = null
    abortRecognition(rec)

    const recorder = mediaRecorderRef.current
    mediaRecorderRef.current = null
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.ondataavailable = null
        recorder.onstop = null
        recorder.stop()
      } catch {
        // Ignore recorder cleanup failure
      }
    }

    stopHardwareStreams()
    chunksRef.current = []
    capturedPhrasesRef.current = []
    confidenceSamplesRef.current = []
    interimRef.current = ''
    activeFieldRef.current = null

    setPhase('idle')
    setActivity(null)
    setNotice(null)
    setInterimText('')
    setDurationMs(0)
  }

  function cancelSpeech() {
    resetSpeech()
    setNotice({
      message: 'Recording canceled. Any text already captured stays in the editor.',
      tone: 'neutral',
    })
  }

  async function processCapturedPayload(payload: CapturedAudioPayload, expectedSessionId: number) {
    setPhase('processing')
    setActivity({ field: payload.field, phase: 'processing' })
    lastCaptureRef.current = payload

    try {
      const result = await transcriptionService.transcribe(
        {
          audio: payload.audio,
          mimeType: payload.mimeType,
          durationMs: payload.durationMs,
          languageCode: payload.languageCode,
          liveTranscriptHint: payload.liveTranscriptHint,
          confidenceHint: payload.confidenceHint,
        },
        activeProviderId,
      )

      if (sessionIdRef.current !== expectedSessionId) return

      setLastTranscription(result)
      setPhase('ready')
      setActivity(null)
      setInterimText('')
      onTranscript(payload.field, result.transcript, result)
      setNotice({
        message: `Transcribed via ${result.metadata.providerName} (${result.metadata.latencyMs}ms). Review or edit below.`,
        tone: 'success',
      })
    } catch (error) {
      if (sessionIdRef.current !== expectedSessionId) return

      setPhase('error')
      setActivity(null)
      setInterimText('')
      const msg =
        error instanceof TranscriptionProviderError
          ? error.message
          : 'Audio processing failed. Click Retry or type directly.'
      setNotice({ message: msg, tone: 'error' })
    }
  }

  async function finalizeCapture(currentSessionId: number, fallbackError?: string) {
    if (sessionIdRef.current !== currentSessionId) return
    const field = activeFieldRef.current
    const languageCode = activeLangRef.current
    if (!field) return

    setPhase('processing')
    setActivity({ field, phase: 'processing' })

    // Give SpeechRecognition a brief flush window to deliver final result after stop()
    const rec = recognitionRef.current
    recognitionRef.current = null
    if (rec) {
      try {
        rec.stop()
      } catch {
        // Ignore stop race
      }
      await new Promise((resolve) => window.setTimeout(resolve, 180))
    }
    if (sessionIdRef.current !== currentSessionId) return

    const recorder = mediaRecorderRef.current
    mediaRecorderRef.current = null
    let audioBlob = new Blob(chunksRef.current, { type: recorder?.mimeType || 'audio/webm' })

    if (recorder && recorder.state !== 'inactive') {
      audioBlob = await new Promise<Blob>((resolve) => {
        const timer = window.setTimeout(() => {
          resolve(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }))
        }, 400)
        recorder.onstop = () => {
          window.clearTimeout(timer)
          resolve(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }))
        }
        try {
          recorder.stop()
        } catch {
          window.clearTimeout(timer)
          resolve(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }))
        }
      })
    }

    stopHardwareStreams()
    if (sessionIdRef.current !== currentSessionId) return

    const elapsed = Math.max(0, Date.now() - startedAtRef.current)
    const finalTranscriptHint = [
      capturedPhrasesRef.current.join(' ').trim(),
      interimRef.current.trim(),
    ]
      .filter(Boolean)
      .join(' ')
      .trim()

    if (fallbackError && !finalTranscriptHint) {
      setPhase('error')
      setActivity(null)
      setInterimText('')
      setNotice({ message: errorMessage(fallbackError), tone: 'error' })
      return
    }

    const avgConfidence = confidenceSamplesRef.current.length
      ? Number(
          (
            confidenceSamplesRef.current.reduce((sum, v) => sum + v, 0) /
            confidenceSamplesRef.current.length
          ).toFixed(2),
        )
      : null

    await processCapturedPayload(
      {
        field,
        audio: audioBlob,
        mimeType: audioBlob.type || 'audio/webm',
        durationMs: elapsed,
        languageCode,
        liveTranscriptHint: finalTranscriptHint,
        confidenceHint: avgConfidence,
      },
      currentSessionId,
    )
  }

  function startWaveformMonitor(stream: MediaStream, currentSessionId: number) {
    const AudioCtx = browser.AudioContext ?? browser.webkitAudioContext
    if (!AudioCtx) return
    try {
      const ctx = new AudioCtx()
      audioContextRef.current = ctx
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 64
      analyser.smoothingTimeConstant = 0.72
      source.connect(analyser)

      const buffer = new Uint8Array(analyser.frequencyBinCount)
      let lastUiUpdate = 0

      const tick = (now: number) => {
        if (sessionIdRef.current !== currentSessionId) return
        if (now - lastUiUpdate > 85) {
          lastUiUpdate = now
          analyser.getByteFrequencyData(buffer)
          const bars: number[] = []
          const step = Math.max(1, Math.floor(buffer.length / WAVEFORM_BAR_COUNT))
          for (let i = 0; i < WAVEFORM_BAR_COUNT; i++) {
            const val = buffer[(i * step) % buffer.length] ?? 0
            // Map 0..255 into clean 8..56px bar heights
            bars.push(Math.max(8, Math.min(56, Math.round(8 + (val / 255) * 48))))
          }
          setWaveform(bars)
        }
        animFrameRef.current = window.requestAnimationFrame(tick)
      }

      animFrameRef.current = window.requestAnimationFrame(tick)
    } catch {
      // Fallback gracefully if AudioContext cannot start
    }
  }

  async function startRecording(field: SpeechField, language: SpeechLanguage) {
    if (unavailable) {
      setPhase('error')
      setNotice({ message: unavailable, tone: 'error' })
      return
    }

    resetSpeech()
    const currentSessionId = ++sessionIdRef.current
    activeFieldRef.current = field
    activeLangRef.current = language
    chunksRef.current = []
    capturedPhrasesRef.current = []
    confidenceSamplesRef.current = []
    interimRef.current = ''

    setPhase('requesting-permission')
    setActivity({ field, phase: 'starting' })
    setDurationMs(0)
    setInterimText('')

    let stream: MediaStream | null = null
    if (hasMediaDevices) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (sessionIdRef.current !== currentSessionId) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        mediaStreamRef.current = stream
        setPermissionState('granted')
      } catch (err) {
        if (sessionIdRef.current !== currentSessionId) return
        const name = err instanceof Error ? err.name : 'NotAllowedError'
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setPermissionState('denied')
        }
        // Only abort completely on permission/capture denial if Recognition also cannot run
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || !Recognition) {
          setPhase('error')
          setActivity(null)
          setNotice({ message: errorMessage(name), tone: 'error' })
          return
        }
      }
    }

    if (stream && typeof MediaRecorder !== 'undefined') {
      try {
        const mimeType = pickAudioMimeType()
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream)
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data)
          }
        }
        mediaRecorderRef.current = recorder
        recorder.start(250)
        startWaveformMonitor(stream, currentSessionId)
      } catch {
        // Proceed with Web Speech if MediaRecorder constructor fails
      }
    }

    startedAtRef.current = Date.now()
    timerIntervalRef.current = window.setInterval(() => {
      if (sessionIdRef.current !== currentSessionId) return
      setDurationMs(Date.now() - startedAtRef.current)
    }, 250)

    if (Recognition) {
      try {
        const recognition = new Recognition()
        recognition.lang = language
        recognition.continuous = true
        recognition.interimResults = true

        recognition.onstart = () => {
          if (sessionIdRef.current !== currentSessionId) return
          setPhase('recording')
          setActivity({ field, phase: 'listening' })
        }

        recognition.onresult = ({ resultIndex, results }) => {
          if (sessionIdRef.current !== currentSessionId) return
          const finals: string[] = []
          const interims: string[] = []
          for (let index = resultIndex; index < results.length; index++) {
            const result = results[index]
            const alt = result[0]
            const text = alt?.transcript.trim() ?? ''
            if (!text) continue
            if (result.isFinal) {
              finals.push(text)
              if (typeof alt?.confidence === 'number' && alt.confidence > 0) {
                confidenceSamplesRef.current.push(alt.confidence)
              }
            } else {
              interims.push(text)
            }
          }

          const joinedInterim = interims.join(' ')
          interimRef.current = joinedInterim

          if (finals.length) {
            capturedPhrasesRef.current.push(finals.join(' '))
          }

          const livePreview = [capturedPhrasesRef.current.join(' ').trim(), joinedInterim.trim()]
            .filter(Boolean)
            .join(' ')
          setInterimText(livePreview)
        }

        recognition.onerror = ({ error }) => {
          if (sessionIdRef.current !== currentSessionId) return
          if (error === 'aborted') return
          void finalizeCapture(currentSessionId, error)
        }

        recognition.onend = () => {
          if (sessionIdRef.current !== currentSessionId) return
          // If still actively recording when browser auto-ended (silence), process captured audio cleanly
          if (recognitionRef.current === recognition) {
            void finalizeCapture(currentSessionId)
          }
        }

        recognitionRef.current = recognition
        recognition.start()
      } catch (err) {
        if (sessionIdRef.current !== currentSessionId) return
        const name = err instanceof Error ? err.name : ''
        if (!mediaRecorderRef.current) {
          stopHardwareStreams()
          setPhase('error')
          setActivity(null)
          setNotice({ message: errorMessage(name), tone: 'error' })
          return
        }
      }
    }

    setPhase('recording')
    setActivity({ field, phase: 'listening' })
  }

  function toggleSpeech(field: SpeechField, language: SpeechLanguage) {
    if (unavailable) {
      setPhase('error')
      setNotice({ message: unavailable, tone: 'error' })
      return
    }

    if (activity?.field === field) {
      if (phase === 'requesting-permission') {
        cancelSpeech()
        return
      }
      if (phase === 'recording') {
        const currentSession = sessionIdRef.current
        setActivity({ field, phase: 'stopping' })
        void finalizeCapture(currentSession)
        return
      }
      if (phase === 'processing') {
        return
      }
    }

    void startRecording(field, language)
  }

  async function retryLastAudio() {
    if (!lastCaptureRef.current) return
    const currentSession = ++sessionIdRef.current
    await processCapturedPayload(lastCaptureRef.current, currentSession)
  }

  function retryRecording(field: SpeechField, language: SpeechLanguage) {
    void startRecording(field, language)
  }

  const seconds = Math.floor(durationMs / 1000)
  const formattedDuration = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  let status = unavailable || notice?.message || ''
  if (phase === 'requesting-permission') {
    status = 'Requesting microphone permission. Allow access if prompted.'
  } else if (phase === 'recording' && activity) {
    status = `Recording (${activity.field}) • ${formattedDuration} — Speak naturally, press Stop when done.`
  } else if (phase === 'processing') {
    status = 'Processing captured audio via active transcription provider...'
  }

  return {
    phase,
    activity,
    unavailable,
    status,
    interimText,
    tone: notice?.tone ?? 'neutral',
    durationMs,
    formattedDuration,
    waveform,
    permissionState,
    providers,
    activeProviderId,
    selectProvider,
    lastTranscription,
    hasRecordedAudio: Boolean(lastCaptureRef.current),
    resetSpeech,
    cancelSpeech,
    toggleSpeech,
    retryLastAudio,
    retryRecording,
  }
}
