import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

type State = { hasError: boolean; message: string }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NagarVoice ErrorBoundary:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-surface-container-lowest rounded-2xl p-6 shadow-xl space-y-4 text-center">
            <h1 className="font-headline-sm text-headline-sm text-error">
              Something went wrong
            </h1>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {this.state.message}
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-semibold"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.removeItem('suno.nagarvoice.reports.v2')
                    window.localStorage.removeItem('suno.nagarvoice.advisories.v1')
                  } catch {
                    // Ignore
                  }
                  window.location.reload()
                }}
                className="px-4 py-2 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md font-semibold"
              >
                Reset Local Cache
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
