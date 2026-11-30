import { WebSpeechAudioProvider } from './providers/webSpeechAudioProvider.ts'
import { WisprFlowProvider } from './providers/wisprFlowProvider.ts'
import {
  TranscriptionProviderError,
  type AudioTranscriptionInput,
  type ProviderAvailability,
  type TranscriptionProvider,
  type TranscriptionProviderId,
  type TranscriptionResult,
} from './types.ts'

export interface ProviderSummary {
  id: TranscriptionProviderId
  name: string
  description: string
  supportedLanguages: readonly string[]
  availability: ProviderAvailability
}

export class TranscriptionService {
  private readonly providers = new Map<TranscriptionProviderId, TranscriptionProvider>()
  private activeProviderId: TranscriptionProviderId = 'web-speech-audio'

  constructor(initialProviders?: TranscriptionProvider[]) {
    const defaults = initialProviders ?? [new WebSpeechAudioProvider(), new WisprFlowProvider()]
    for (const provider of defaults) {
      this.providers.set(provider.id, provider)
    }
  }

  listProviders(): ProviderSummary[] {
    return Array.from(this.providers.values()).map((provider) => ({
      id: provider.id,
      name: provider.name,
      description: provider.description,
      supportedLanguages: provider.supportedLanguages,
      availability: provider.getAvailability(),
    }))
  }

  getActiveProviderId(): TranscriptionProviderId {
    return this.activeProviderId
  }

  getProvider(id: TranscriptionProviderId): TranscriptionProvider {
    const provider = this.providers.get(id)
    if (!provider) {
      throw new TranscriptionProviderError(
        'PROVIDER_NOT_FOUND',
        `Transcription provider "${id}" is not registered.`,
      )
    }
    return provider
  }

  setActiveProvider(id: TranscriptionProviderId): ProviderSummary {
    const provider = this.getProvider(id)
    const availability = provider.getAvailability()
    if (!availability.enabled) {
      throw new TranscriptionProviderError(
        'PROVIDER_DISABLED',
        availability.reason || `Provider "${provider.name}" is disabled.`,
      )
    }
    this.activeProviderId = id
    return {
      id: provider.id,
      name: provider.name,
      description: provider.description,
      supportedLanguages: provider.supportedLanguages,
      availability,
    }
  }

  async transcribe(
    input: AudioTranscriptionInput,
    providerId?: TranscriptionProviderId,
  ): Promise<TranscriptionResult> {
    const targetId = providerId ?? this.activeProviderId
    const provider = this.getProvider(targetId)
    const availability = provider.getAvailability()

    if (!availability.enabled) {
      throw new TranscriptionProviderError(
        'PROVIDER_DISABLED',
        availability.reason || `Provider "${provider.name}" is disabled.`,
      )
    }

    return provider.transcribe(input)
  }
}

export const transcriptionService = new TranscriptionService()
