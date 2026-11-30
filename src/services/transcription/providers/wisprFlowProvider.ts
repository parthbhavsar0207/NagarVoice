import {
  TranscriptionProviderError,
  type AudioTranscriptionInput,
  type ProviderAvailability,
  type TranscriptionProvider,
  type TranscriptionResult,
} from '../types.ts'

/**
 * Contract for a future backend proxy that forwards multipart audio to an
 * officially provisioned server-side Wispr Flow Voice Interface integration.
 *
 * Security rule: API keys MUST stay strictly on the server (never in Vite client bundles).
 */
export interface WisprServerProxyContract {
  proxyEndpoint: string
  authorized: boolean
}

export class WisprFlowProvider implements TranscriptionProvider {
  readonly id = 'wispr-flow' as const
  readonly name = 'Wispr Flow Voice Interface (Adapter)'
  readonly description =
    'Disabled integration adapter reserved for official Wispr Flow API access via a secure server-side credential proxy.'
  readonly supportedLanguages = ['en-IN', 'en-US', 'hi-IN'] as const

  private readonly config: WisprServerProxyContract

  constructor(config?: Partial<WisprServerProxyContract>) {
    // Always disabled by default unless an authenticated server-side proxy is explicitly provisioned.
    this.config = {
      proxyEndpoint: config?.proxyEndpoint?.trim() ?? '',
      authorized: Boolean(config?.authorized && config?.proxyEndpoint?.trim()),
    }
  }

  getAvailability(): ProviderAvailability {
    return {
      enabled: false,
      status: 'disabled',
      requiresServerProxy: true,
      reason:
        'Disabled until official Wispr Flow Voice Interface API credentials and a server-side proxy endpoint are configured.',
    }
  }

  async transcribe(_input: AudioTranscriptionInput): Promise<TranscriptionResult> {
    if (!this.config.authorized || !this.config.proxyEndpoint) {
      throw new TranscriptionProviderError(
        'PROVIDER_DISABLED',
        'Wispr Flow adapter is disabled: legitimate Wispr API credentials and a server-side proxy are not configured.',
      )
    }

    throw new TranscriptionProviderError(
      'PROVIDER_DISABLED',
      'Wispr Flow adapter remains inactive pending official API specification verification.',
    )
  }
}
