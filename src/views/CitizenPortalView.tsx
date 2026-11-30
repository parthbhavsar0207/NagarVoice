import { useEffect, useState } from 'react'
import { LocationAddressControl, formatFullAddress } from '../components/LocationAddressControl.tsx'
import type { StructuredAddress } from '../components/LocationAddressControl.tsx'
import { PhotoCaptureControl } from '../components/PhotoCaptureControl.tsx'
import { getLanguageOption } from '../data/indianLanguages.ts'
import type { CivicReport } from '../data/reportsStore.ts'
import { processCivicTranscript } from '../services/civicAiProcessor.ts'
import { needsEnglishTranslation, translateToEnglish } from '../services/translationService.ts'
import type { TranscriptionResult } from '../services/transcription/types.ts'
import type { MicPermissionState, SpeechActivity, SpeechField, VoicePhase } from '../useSpeechRecognition.ts'

type CitizenPortalProps = {
  reports: CivicReport[]
  address: StructuredAddress
  onAddressChange: (next: StructuredAddress) => void
  languageId: string
  speechPhase: VoicePhase
  speechActivity: SpeechActivity | null
  speechStatus: string
  speechInterim: string
  speechTone: 'neutral' | 'error' | 'success'
  speechUnavailable: string
  speechWaveform: number[]
  speechDuration: string
  speechPermission: MicPermissionState
  lastTranscription: TranscriptionResult | null
  hasRecordedAudio: boolean
  onToggleSpeech: (field: SpeechField) => void
  onRetryRecording: (field: SpeechField) => void
  onRetryTranscription: () => Promise<void>
  onResetSpeech: () => void
  draftIssue: string
  onDraftIssueChange: (text: string) => void
  draftPhotos: string[]
  onDraftPhotosChange: (photos: string[]) => void
  onSubmitQuickReport: (issue: string, location: string, photos: string[], englishTranslation?: string) => void
  onOpenVoiceStudio: () => void
  onViewAllReports: () => void
  onSelectReport: (reportId: string) => void
  onNotify: (msg: string) => void
  openLocationEditorSignal: number
}

export function CitizenPortalView({
  reports,
  address,
  onAddressChange,
  languageId,
  speechPhase,
  speechActivity,
  speechStatus,
  speechInterim,
  speechTone,
  speechUnavailable,
  speechWaveform,
  speechDuration,
  speechPermission,
  lastTranscription,
  hasRecordedAudio,
  onToggleSpeech,
  onRetryRecording,
  onRetryTranscription,
  onResetSpeech,
  draftIssue,
  onDraftIssueChange,
  draftPhotos,
  onDraftPhotosChange,
  onSubmitQuickReport,
  onOpenVoiceStudio,
  onViewAllReports,
  onSelectReport,
  onNotify,
  openLocationEditorSignal,
}: CitizenPortalProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'resolved'>('all')
  const [showComposer, setShowComposer] = useState(false)
  const [englishTranslation, setEnglishTranslation] = useState('')
  const [translating, setTranslating] = useState(false)
  const [translationError, setTranslationError] = useState('')

  const langOption = getLanguageOption(languageId)
  const isRecordingIssue = speechActivity?.field === 'issue' && speechPhase === 'recording'
  const isProcessingIssue = speechPhase === 'processing' && (!speechActivity || speechActivity.field === 'issue')
  const isRequestingPerm = speechPhase === 'requesting-permission'

  // Keep balanced rows (max 6 cards in 3-col grid)
  const citizenReports = reports.slice(0, 6)
  const activeCount = citizenReports.filter((r) => r.status !== 'resolved' && r.status !== 'rejected').length
  const resolvedCount = citizenReports.filter((r) => r.status === 'resolved').length
  const filteredReports = citizenReports.filter((r) => {
    if (filterMode === 'active') return r.status !== 'resolved' && r.status !== 'rejected'
    if (filterMode === 'resolved') return r.status === 'resolved'
    return true
  })

  function handleTrySampleVoice() {
    onResetSpeech()
    onDraftIssueChange(langOption.sampleTranscript)
    setShowComposer(true)
    onNotify(`Loaded ${langOption.name} sample report.`)
  }

  function handleHeroMicClick() {
    if (speechUnavailable) {
      setShowComposer(true)
      onNotify(speechUnavailable)
      return
    }
    setShowComposer(true)
    onToggleSpeech('issue')
  }

  const displayedTranscript =
    speechInterim && speechActivity?.field === 'issue'
      ? draftIssue
        ? `${draftIssue} ${speechInterim}`
        : speechInterim
      : draftIssue

  const showQuickTranslation = needsEnglishTranslation(displayedTranscript, languageId)

  async function handleQuickTranslate(text: string, signal?: AbortSignal) {
    const clean = text.trim()
    if (!clean || !needsEnglishTranslation(clean, languageId)) {
      setEnglishTranslation('')
      setTranslationError('')
      return
    }
    setTranslating(true)
    setTranslationError('')
    try {
      const res = await translateToEnglish(clean, langOption.code, signal)
      if (!signal?.aborted) setEnglishTranslation(res.translatedText)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (!signal?.aborted) setTranslationError('Translation unavailable offline.')
    } finally {
      if (!signal?.aborted) setTranslating(false)
    }
  }

  useEffect(() => {
    const clean = displayedTranscript.trim()
    if (!clean || !needsEnglishTranslation(clean, languageId)) {
      setEnglishTranslation('')
      setTranslationError('')
      setTranslating(false)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void handleQuickTranslate(clean, controller.signal)
    }, 450)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [displayedTranscript, languageId, langOption.code])

  const quickAiSummary = displayedTranscript.trim()
    ? processCivicTranscript({
        transcript: displayedTranscript,
        addressStreet: address.street,
        addressCity: address.city,
        photoCount: draftPhotos.length,
      })
    : null

  return (
    <div className="flex flex-col w-full pb-space-xl">
      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg mb-space-xl items-start">
        {/* Left 7 Cols: Voice Interaction Deck */}
        <div className="lg:col-span-7 flex flex-col gap-space-md min-w-0">
          <div className="space-y-space-xs">
            <div className="inline-flex items-center gap-1.5 text-primary font-label-md text-label-md uppercase tracking-wider">
              <span className="material-symbols-outlined text-[16px]">campaign</span>
              Citizen Civic Governance
            </div>
            <h1 className="font-headline-xl text-headline-xl tracking-tight text-on-surface">
              Your city. <span className="text-primary-container">Your voice.</span>
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl">
              Report road potholes, broken footpaths, and civic hazards in seconds. Speak or type in your state&apos;s regional language across India.
            </p>
          </div>

          {/* Hero Voice Master Card */}
          <div className="bg-surface-container-lowest rounded-2xl p-space-md sm:p-space-lg shadow-md relative overflow-hidden">
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-primary/5 blur-3xl pointer-events-none"></div>

            <div className="flex flex-wrap items-center justify-between gap-space-sm mb-space-md">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isRecordingIssue
                      ? 'bg-error animate-ping'
                      : isProcessingIssue || isRequestingPerm
                        ? 'bg-tertiary animate-pulse'
                        : 'bg-primary'
                  }`}
                ></span>
                <span
                  className={`font-label-md text-label-md ${
                    isRecordingIssue
                      ? 'text-error font-bold'
                      : isProcessingIssue
                        ? 'text-tertiary font-bold'
                        : 'text-on-surface'
                  }`}
                >
                  {isRequestingPerm
                    ? 'Requesting Mic Permission...'
                    : isRecordingIssue
                      ? `Recording (${langOption.nativeName}) • ${speechDuration}`
                      : isProcessingIssue
                        ? 'Processing Audio...'
                        : 'Voice Sensor Ready'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label-sm text-[11px]">
                Mic:{' '}
                <strong className="text-primary">
                  {speechPermission === 'granted'
                    ? 'Permitted'
                    : speechPermission === 'denied'
                      ? 'Blocked'
                      : speechPermission === 'unsupported'
                        ? 'Text Mode'
                        : 'Prompt'}
                </strong>
              </span>
            </div>

            {/* Active State Language Banner */}
            <div className="mb-space-sm px-3 py-2 rounded-xl bg-surface-container-low flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-label-sm font-label-sm">
                <span className="material-symbols-outlined text-[16px] text-primary">language</span>
                <span className="text-on-surface-variant">Active Language:</span>
                <strong className="text-primary">
                  {langOption.nativeName} ({langOption.name})
                </strong>
              </div>
              <span className="font-label-sm text-label-sm text-outline truncate max-w-full">
                {langOption.states}
              </span>
            </div>

            {/* Central Voice Hub */}
            <div className="flex flex-col items-center justify-center py-space-md relative">
              <div className="relative flex items-center justify-center w-44 h-44 mb-space-sm">
                <div
                  className={`absolute w-44 h-44 rounded-full transition-transform duration-700 ease-out ${
                    speechActivity?.field === 'issue' ? 'scale-105 bg-error/10' : 'scale-90 bg-primary/10'
                  }`}
                ></div>
                <div
                  className={`absolute w-36 h-36 rounded-full transition-transform duration-500 ease-out ${
                    speechActivity?.field === 'issue' ? 'scale-110 bg-error/15' : 'scale-95 bg-primary/15'
                  }`}
                ></div>
                <div
                  className={`absolute w-28 h-28 rounded-full transition-transform duration-300 ease-out ${
                    speechActivity?.field === 'issue' ? 'scale-125 bg-error/20' : 'bg-primary/20'
                  }`}
                ></div>

                <button
                  type="button"
                  id="mic-main-btn"
                  disabled={isProcessingIssue}
                  aria-label={
                    isRecordingIssue
                      ? 'Stop Voice Report'
                      : isProcessingIssue
                        ? 'Processing Audio'
                        : 'Start Voice Report'
                  }
                  onClick={handleHeroMicClick}
                  className={`relative z-10 w-24 h-24 rounded-full text-on-primary shadow-xl transition-all duration-300 flex flex-col items-center justify-center active:scale-95 group focus:outline-none disabled:opacity-75 ${
                    isRecordingIssue
                      ? 'bg-error hover:bg-error/90'
                      : isProcessingIssue
                        ? 'bg-tertiary'
                        : 'bg-primary-container hover:bg-primary'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[38px] transition-transform ${
                      isProcessingIssue ? 'animate-spin' : 'group-hover:scale-110'
                    }`}
                  >
                    {isProcessingIssue ? 'progress_activity' : isRecordingIssue ? 'stop' : 'mic'}
                  </span>
                  <span className="font-label-sm text-[10px] tracking-wide mt-0.5 uppercase opacity-90">
                    {isProcessingIssue ? 'Wait' : isRecordingIssue ? 'Stop' : 'Tap to speak'}
                  </span>
                </button>
              </div>

              <div className="text-center space-y-1">
                <div className="font-headline-sm text-headline-sm text-on-surface">
                  {isProcessingIssue
                    ? 'Processing voice input...'
                    : langOption.id === 'en-IN'
                      ? 'Tap to Speak'
                      : `Tap to Speak / ${langOption.tapPrompt}`}
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {speechStatus || 'Press once, describe the issue clearly, and press Stop when finished.'}
                </p>
              </div>

              {isRecordingIssue && (
                <div className="w-full max-w-sm flex items-center justify-between gap-2 h-12 mt-space-sm py-2 px-space-md bg-surface-container-low rounded-xl">
                  <div className="flex items-center gap-0.5 flex-1 justify-center h-8">
                    {speechWaveform.slice(0, 14).map((bar, i) => (
                      <span
                        key={i}
                        className="w-1 bg-primary rounded-full transition-all duration-100"
                        style={{ height: `${Math.max(6, Math.round(bar * 0.55))}px` }}
                      ></span>
                    ))}
                  </div>
                  <span className="text-error font-label-sm text-label-sm font-mono font-bold shrink-0">
                    ● {speechDuration}
                  </span>
                </div>
              )}

              {speechTone === 'error' && speechStatus && (
                <div className="mt-3 w-full max-w-md p-2.5 rounded-lg bg-error-container/50 text-on-error-container font-label-sm text-label-sm text-center space-y-2">
                  <div>{speechStatus}</div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRetryRecording('issue')}
                      className="px-2.5 py-1 rounded-md bg-surface-container-lowest text-primary font-semibold shadow-sm hover:bg-surface-container"
                    >
                      Retry Recording
                    </button>
                    {hasRecordedAudio && (
                      <button
                        type="button"
                        onClick={() => void onRetryTranscription()}
                        className="px-2.5 py-1 rounded-md bg-surface-container-lowest text-on-surface font-semibold shadow-sm hover:bg-surface-container"
                      >
                        Reprocess Audio
                      </button>
                    )}
                  </div>
                </div>
              )}

              {lastTranscription && speechPhase === 'ready' && (
                <div className="mt-2 inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-secondary-container/40 text-on-secondary-container font-label-sm text-[11px] font-semibold">
                  <span>{lastTranscription.metadata.providerName}</span>
                  <span>• {lastTranscription.language}</span>
                  <span>• {lastTranscription.metadata.latencyMs}ms</span>
                </div>
              )}
            </div>

            {/* Printed Transcript & Photo Capture Composer */}
            {(showComposer || displayedTranscript.trim().length > 0 || draftPhotos.length > 0) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const finalText = displayedTranscript.trim()
                  if (!finalText) return
                  onResetSpeech()
                  onSubmitQuickReport(
                    finalText,
                    formatFullAddress(address),
                    draftPhotos,
                    englishTranslation.trim() || undefined,
                  )
                }}
                className="mt-space-sm p-space-md rounded-xl bg-surface-container-low space-y-3"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label htmlFor="quick-issue-input" className="font-label-md text-label-md text-on-surface font-semibold">
                    Printed Transcript ({langOption.nativeName})
                  </label>
                  <div className="flex items-center gap-3">
                    {displayedTranscript.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleQuickTranslate(displayedTranscript)}
                        disabled={translating}
                        className="text-secondary font-label-sm text-label-sm font-semibold hover:underline flex items-center gap-1 disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-[15px]">translate</span>
                        {translating ? 'Translating...' : 'Translate to English'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenVoiceStudio}
                      className="text-primary font-label-sm text-label-sm font-semibold hover:underline"
                    >
                      Open Full Report Studio →
                    </button>
                  </div>
                </div>

                <textarea
                  id="quick-issue-input"
                  rows={3}
                  value={displayedTranscript}
                  onChange={(e) => {
                    if (speechActivity?.field === 'issue') onResetSpeech()
                    onDraftIssueChange(e.target.value)
                  }}
                  placeholder={`Speak or type in ${langOption.name} (${langOption.nativeName})...`}
                  className="w-full p-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
                />

                {(showQuickTranslation || englishTranslation || translating || translationError) &&
                  displayedTranscript.trim().length > 0 && (
                    <div className="p-2.5 rounded-lg bg-surface-container-lowest ring-1 ring-outline-variant/40">
                      <span className="font-label-sm text-[11px] font-bold text-primary uppercase tracking-wider block">
                        English Translation
                      </span>
                      <p
                        aria-live="polite"
                        className={`font-body-sm text-body-sm mt-0.5 ${
                          translationError
                            ? 'text-error'
                            : translating
                              ? 'text-on-surface-variant italic'
                              : 'text-on-surface font-medium'
                        }`}
                      >
                        {translationError ||
                          (translating ? 'Translating to English...' : englishTranslation || '—')}
                      </p>
                    </div>
                  )}

                {quickAiSummary && (
                  <div className="p-2.5 rounded-lg bg-surface-container-lowest ring-1 ring-outline-variant/50 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-label-sm">
                      <span className="font-bold text-primary">
                        AI Extracted: {quickAiSummary.category} • {quickAiSummary.urgency.label} ({quickAiSummary.urgency.score}/100)
                      </span>
                      {quickAiSummary.locationMentions.length > 0 && (
                        <span className="text-on-surface-variant">
                          Landmarks: {quickAiSummary.locationMentions.join(', ')}
                        </span>
                      )}
                    </div>
                    {quickAiSummary.clarificationQuestion && (
                      <p className="text-[11px] text-tertiary font-medium">
                        Suggestion: {quickAiSummary.clarificationQuestion}
                      </p>
                    )}
                  </div>
                )}

                <PhotoCaptureControl
                  photos={draftPhotos}
                  onChange={onDraftPhotosChange}
                  onNotify={onNotify}
                  compact
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSpeech()
                      onDraftIssueChange('')
                      onDraftPhotosChange([])
                    }}
                    className="px-3 py-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container font-label-sm text-label-sm"
                  >
                    Clear All
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onOpenVoiceStudio}
                      className="px-3.5 py-2 rounded-lg bg-surface-container-lowest text-primary ring-1 ring-outline-variant font-label-md text-label-md font-semibold hover:bg-surface-container"
                    >
                      Continue in Studio
                    </button>
                    <button
                      type="submit"
                      disabled={!displayedTranscript.trim()}
                      className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-primary-container disabled:opacity-50"
                    >
                      Submit Report
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Localized Sample Prompt Trigger Pill */}
            <div className="mt-space-sm p-space-sm bg-surface-container-low rounded-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-space-sm min-w-0 overflow-hidden">
              <div className="flex items-center gap-2 text-on-surface-variant font-body-sm text-body-sm min-w-0 flex-1 overflow-hidden">
                <span className="material-symbols-outlined text-tertiary text-[18px] shrink-0">
                  tips_and_updates
                </span>
                <span className="truncate block min-w-0 flex-1">
                  e.g.{' '}
                  <span className="font-semibold text-on-surface">
                    &ldquo;{langOption.sampleTranscript}&rdquo;
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={handleTrySampleVoice}
                className="shrink-0 self-start sm:self-auto px-3 py-1 rounded-lg bg-surface-container-lowest font-label-sm text-label-sm text-primary hover:bg-surface-container-high transition-colors shadow-sm"
              >
                Try {langOption.nativeName} Sample
              </button>
            </div>

            {/* Alternative Typing & Camera Entry */}
            <div className="mt-space-md pt-space-sm flex items-center justify-between gap-2 text-on-surface-variant font-label-sm text-label-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-[16px] text-outline shrink-0">keyboard</span>
                <span className="truncate">Prefer typing or attaching a photo?</span>
              </div>
              <button
                type="button"
                onClick={() => setShowComposer((v) => !v)}
                className="font-label-lg text-label-lg text-primary hover:text-primary-container transition-colors flex items-center gap-1 shrink-0"
              >
                <span>{showComposer ? 'Hide composer' : 'Type / Attach Photo'}</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: GPS / Address Search / Manual Address + Impact */}
        <div className="lg:col-span-5 flex flex-col gap-space-md min-w-0">
          <LocationAddressControl
            address={address}
            onAddressChange={onAddressChange}
            onNotify={onNotify}
            forceOpenManualSignal={openLocationEditorSignal}
            onVoiceLocationClick={speechUnavailable ? undefined : () => onToggleSpeech('location')}
            isListeningLocation={speechActivity?.field === 'location'}
          />

          <div className="bg-primary text-on-primary rounded-2xl p-space-md shadow-md relative overflow-hidden">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="font-label-sm text-label-sm uppercase tracking-wider text-primary-fixed opacity-90">
                  City Impact
                </div>
                <div className="font-headline-lg text-headline-lg font-bold">3,410+</div>
                <div className="font-body-sm text-body-sm text-primary-fixed-dim">
                  Road hazards & infrastructure defects resolved across municipal wards.
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[28px]">verified</span>
              </div>
            </div>

            <div className="mt-space-md pt-space-xs">
              <div className="flex justify-between font-label-sm text-label-sm text-primary-fixed mb-1">
                <span>Average Ward Triage Speed</span>
                <span className="font-bold">4.2 Hours</span>
              </div>
              <div className="w-full h-2 rounded-full bg-on-primary/20 overflow-hidden">
                <div className="h-full bg-secondary-fixed rounded-full" style={{ width: '78%' }}></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How NagarVoice Works in 3 Steps */}
      <section className="mb-space-xl">
        <div className="bg-surface-container-low rounded-2xl p-space-md lg:p-space-lg">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-md gap-2">
            <div>
              <span className="font-label-md text-label-md uppercase text-primary tracking-wider">
                Acoustic Pipeline
              </span>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                How NagarVoice Works in 3 Steps
              </h2>
            </div>
            <div className="font-body-sm text-body-sm text-on-surface-variant">
              Zero complex forms, instant camera & voice support
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
            <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
              <div className="space-y-space-xs">
                <div className="w-10 h-10 rounded-lg bg-surface-container text-primary font-bold font-headline-sm flex items-center justify-center">
                  01
                </div>
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Speak Naturally</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Describe the pothole, fallen tree branch, or water-logging in any Indian state language and snap a photo with your camera.
                </p>
              </div>
              <div className="mt-space-sm pt-space-xs flex items-center gap-1.5 text-primary font-label-sm text-label-sm">
                <span className="material-symbols-outlined text-[16px]">mic_external_on</span>
                <span>Multilingual Speech-to-Text</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
              <div className="space-y-space-xs">
                <div className="w-10 h-10 rounded-lg bg-surface-container text-primary font-bold font-headline-sm flex items-center justify-center">
                  02
                </div>
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Confirm Address</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Auto-detect your location via GPS or search and enter your exact street, locality, city, and pincode manually.
                </p>
              </div>
              <div className="mt-space-sm pt-space-xs flex items-center gap-1.5 text-primary font-label-sm text-label-sm">
                <span className="material-symbols-outlined text-[16px]">pin_drop</span>
                <span>GPS & Manual Address</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
              <div className="space-y-space-xs">
                <div className="w-10 h-10 rounded-lg bg-surface-container text-primary font-bold font-headline-sm flex items-center justify-center">
                  03
                </div>
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Dispatched to Ward</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Work orders reach field engineers with geo-pins, photo evidence, transcribed voice notes, and live tracking IDs.
                </p>
              </div>
              <div className="mt-space-sm pt-space-xs flex items-center gap-1.5 text-primary font-label-sm text-label-sm">
                <span className="material-symbols-outlined text-[16px]">send_and_archive</span>
                <span>Ward Engineer Dispatch</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* My Recent Reports Section */}
      <section className="flex flex-col gap-space-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
          <div className="flex items-center gap-space-sm">
            <h2 className="font-headline-lg text-headline-lg text-on-surface">My Recent Reports</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high font-label-sm text-label-sm text-on-surface-variant">
              {reports.length} Total
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-space-xs">
            <div className="flex p-0.5 bg-surface-container rounded-lg">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1 font-label-md text-label-md rounded-md transition-colors ${
                  filterMode === 'all'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                All ({citizenReports.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('active')}
                className={`px-3 py-1 font-label-md text-label-md rounded-md transition-colors ${
                  filterMode === 'active'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('resolved')}
                className={`px-3 py-1 font-label-md text-label-md rounded-md transition-colors ${
                  filterMode === 'resolved'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Resolved ({resolvedCount})
              </button>
            </div>

            <button
              type="button"
              onClick={onViewAllReports}
              className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary font-label-sm text-label-sm font-semibold transition-colors"
            >
              View All ({reports.length}) →
            </button>
          </div>
        </div>

        {filteredReports.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-md">
            {filteredReports.map((report) => {
              const isResolved = report.status === 'resolved'
              const isImmediate = report.urgencyLabel === 'Immediate'
              const isAcknowledged = report.status === 'acknowledged'

              return (
                <article
                  key={report.id}
                  className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-space-sm">
                      <span className="font-label-sm text-label-sm font-bold text-primary tracking-wider">
                        #{report.id}
                      </span>
                      {isResolved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
                          <span className="material-symbols-outlined text-[14px]">check_circle</span>
                          {report.statusLabel}
                        </span>
                      ) : isImmediate ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm">
                          <span className="material-symbols-outlined text-[12px]">warning</span>
                          {report.statusLabel}
                        </span>
                      ) : isAcknowledged ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-label-sm">
                          <span className="material-symbols-outlined text-[12px]">verified</span>
                          {report.statusLabel}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>
                          {report.statusLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="font-headline-sm text-headline-sm text-on-surface mb-1">
                      {report.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-on-surface-variant font-body-sm text-body-sm mb-space-sm">
                      <span className="material-symbols-outlined text-[16px] text-outline shrink-0">
                        place
                      </span>
                      <span className="truncate">{report.location}</span>
                    </div>

                    <div className="p-space-xs px-space-sm bg-surface-container-low rounded-lg text-on-surface-variant font-body-sm text-body-sm mb-space-sm">
                      <div className="flex items-center gap-1 text-[11px] font-label-sm text-primary mb-0.5">
                        <span className="material-symbols-outlined text-[14px]">volume_up</span>
                        <span>Audio Transcript ({report.languageLabel})</span>
                      </div>
                      <p className="italic text-on-surface text-[13px] line-clamp-2">
                        &ldquo;{report.rawTranscript}&rdquo;
                      </p>
                    </div>

                    <div className="space-y-1 text-on-surface-variant font-label-sm text-label-sm mb-space-sm">
                      <div className="flex items-center gap-1.5 text-primary">
                        <span className="material-symbols-outlined text-[16px]">
                          {isResolved ? 'task_alt' : 'engineering'}
                        </span>
                        <span className="font-medium line-clamp-1">{report.dispatchUpdate}</span>
                      </div>
                      <div className="text-outline text-[11px] pl-5">ETA: {report.eta}</div>
                    </div>
                  </div>

                  <div className="pt-space-sm flex items-center justify-between font-label-sm text-label-sm text-outline">
                    <span>{report.relativeTime}</span>
                    <button
                      type="button"
                      onClick={() => onSelectReport(report.id)}
                      className="text-primary font-bold hover:underline inline-flex items-center gap-0.5"
                    >
                      <span>{isResolved ? 'Resolution Proof' : 'Details'}</span>
                      <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="bg-surface-container-lowest rounded-2xl p-space-xl text-center shadow-sm">
            <div className="w-16 h-16 mx-auto mb-space-sm rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant">
              <span className="material-symbols-outlined text-[32px]">voice_chat</span>
            </div>
            <h3 className="font-headline-md text-headline-md text-on-surface mb-1">
              No matching reports
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-md mx-auto mb-space-md">
              Tap the microphone above to speak a new civic report or switch filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterMode('all')
                window.scrollTo({ top: 0, behavior: 'smooth' })
                document.getElementById('mic-main-btn')?.focus()
              }}
              className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label-lg text-label-lg hover:bg-primary-container shadow transition-all"
            >
              Record a Voice Report
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
