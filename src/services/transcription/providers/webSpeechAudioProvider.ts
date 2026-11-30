import { INDIAN_STATE_LANGUAGES } from '../../../data/indianLanguages.ts'
import {
  TranscriptionProviderError,
  type AudioTranscriptionInput,
  type ProviderAvailability,
  type TranscriptionProvider,
  type TranscriptionResult,
} from '../types.ts'

function normalizeTranscript(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  if (/^[a-z]/.test(cleaned)) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
  }
  return cleaned
}

export class WebSpeechAudioProvider implements TranscriptionProvider {
  readonly id = 'web-speech-audio' as const
  readonly name = 'Browser Speech + Audio Capture'
  readonly description =
    'Captures live microphone audio (MediaRecorder) alongside browser SpeechRecognition for Hindi, English (India), and regional locales.'
  readonly supportedLanguages = INDIAN_STATE_LANGUAGES.map((l) => l.code)

  getAvailability(): ProviderAvailability {
    if (typeof window === 'undefined') {
      return {
        enabled: true,
        status: 'degraded',
        reason: 'Running outside a browser context; expects a captured audio blob + transcript hint.',
      }
    }
    const win = window as Window & {
      SpeechRecognition?: unknown
      webkitSpeechRecognition?: unknown
    }
    const hasSpeech = Boolean(win.SpeechRecognition ?? win.webkitSpeechRecognition)
    const hasMediaRecorder = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

    if (!window.isSecureContext) {
      return {
        enabled: false,
        status: 'disabled',
        reason: 'Microphone and speech recognition require HTTPS or localhost.',
      }
    }
    if (!hasMediaRecorder && !hasSpeech) {
      return {
        enabled: false,
        status: 'disabled',
        reason: 'This browser does not support microphone recording or Web Speech dictation.',
      }
    }
    if (!hasSpeech) {
      return {
        enabled: true,
        status: 'degraded',
        reason: 'Microphone recording is available, but this browser lacks built-in SpeechRecognition. Type or retry in Chrome/Edge.',
      }
    }
    return {
      enabled: true,
      status: 'ready',
    }
  }

  async transcribe(input: AudioTranscriptionInput): Promise<TranscriptionResult> {
    const startedAt = performance.now()
    const warnings: string[] = []

    if (!input.audio || (input.audio.size === 0 && !input.liveTranscriptHint?.trim())) {
      throw new TranscriptionProviderError(
        'EMPTY_AUDIO',
        'No audio frames were captured from your microphone. Check mic input and retry.',
      )
    }

    const transcript = normalizeTranscript(input.liveTranscriptHint ?? '')
    if (!transcript) {
      const avail = this.getAvailability()
      if (avail.status === 'degraded' && avail.reason) {
        throw new TranscriptionProviderError('NO_SPEECH', avail.reason)
      }
      throw new TranscriptionProviderError(
        'NO_SPEECH',
        'No recognizable words were transcribed from your recording. Speak clearly near the mic and click Retry.',
      )
    }

    if (!this.supportedLanguages.includes(input.languageCode)) {
      warnings.push(`Locale ${input.languageCode} processed with best-effort speech fallback.`)
    }

    const latencyMs = Math.max(12, Math.round(performance.now() - startedAt))
    return {
      transcript,
      language: input.languageCode,
      metadata: {
        providerId: this.id,
        providerName: this.name,
        latencyMs,
        durationMs: Math.max(0, Math.round(input.durationMs)),
        audioBytes: input.audio.size,
        mimeType: input.mimeType || input.audio.type || 'audio/webm',
        confidence: typeof input.confidenceHint === 'number' ? input.confidenceHint : 0.92,
        mode: 'browser-speech-capture',
        warnings: warnings.length ? warnings : undefined,
      },
    }
  }
}
