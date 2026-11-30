export type TranscriptionProviderId = 'web-speech-audio' | 'wispr-flow'

export interface ProviderAvailability {
  enabled: boolean
  status: 'ready' | 'degraded' | 'disabled'
  reason?: string
  requiresServerProxy?: boolean
}

export interface AudioTranscriptionInput {
  audio: Blob
  mimeType: string
  durationMs: number
  languageCode: string
  liveTranscriptHint?: string
  confidenceHint?: number | null
}

export interface TranscriptionMetadata {
  providerId: TranscriptionProviderId
  providerName: string
  latencyMs: number
  durationMs: number
  audioBytes: number
  mimeType: string
  confidence: number | null
  mode: 'browser-speech-capture' | 'server-proxy' | 'disabled'
  warnings?: string[]
}

export interface TranscriptionResult {
  transcript: string
  language: string
  metadata: TranscriptionMetadata
}

export class TranscriptionProviderError extends Error {
  readonly code:
    | 'PROVIDER_NOT_FOUND'
    | 'PROVIDER_DISABLED'
    | 'EMPTY_AUDIO'
    | 'NO_SPEECH'
    | 'UNSUPPORTED_LANGUAGE'
    | 'PROCESSING_FAILED'

  constructor(code: TranscriptionProviderError['code'], message: string) {
    super(message)
    this.name = 'TranscriptionProviderError'
    this.code = code
  }
}

export interface TranscriptionProvider {
  readonly id: TranscriptionProviderId
  readonly name: string
  readonly description: string
  readonly supportedLanguages: readonly string[]
  getAvailability(): ProviderAvailability
  transcribe(input: AudioTranscriptionInput): Promise<TranscriptionResult>
}
