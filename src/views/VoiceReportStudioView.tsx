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

const CATEGORIES = [
  'Pothole',
  'Drainage & Safety',
  'Waterlogging',
  'Streetlights & Electrics',
  'Obstruction',
  'Traffic Safety',
]

export function VoiceReportStudioView({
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
  draftClarification,
  onDraftClarificationChange,
  draftPhotos,
  onDraftPhotosChange,
  onCreateReport,
  onTrackReport,
  onBackHome,
  onNotify,
}: {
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
  draftClarification: string
  onDraftClarificationChange: (text: string) => void
  draftPhotos: string[]
  onDraftPhotosChange: (photos: string[]) => void
  onCreateReport: (params: {
    rawTranscript: string
    englishTranslation?: string
    title?: string
    aiAssessment?: string
    audioDuration?: string
    confidence?: string
    location: string
    city?: string
    state?: string
    coordinates?: string
    clarification?: string
    languageLabel: string
    category?: string
    urgencyScore?: number
    photos?: string[]
  }) => CivicReport
  onTrackReport: (reportId: string) => void
  onBackHome: () => void
  onNotify: (msg: string) => void
}) {
  const langOption = getLanguageOption(languageId)
  const [categoryOverride, setCategoryOverride] = useState<string | null>(null)
  const [createdReport, setCreatedReport] = useState<CivicReport | null>(null)
  const [playingSample, setPlayingSample] = useState(false)
  const [englishTranslation, setEnglishTranslation] = useState('')
  const [translating, setTranslating] = useState(false)
  const [translationError, setTranslationError] = useState('')

  const isRecordingIssue = speechActivity?.field === 'issue' && speechPhase === 'recording'
  const isProcessingIssue =
    speechPhase === 'processing' && (!speechActivity || speechActivity.field === 'issue')
  const isRequestingPerm = speechPhase === 'requesting-permission'
  const isListeningClarification =
    speechActivity?.field === 'clarification' && speechPhase === 'recording'

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel()
    }
  }, [])

  useEffect(() => {
    if (!createdReport) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCreatedReport(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [createdReport])

  const displayedText =
    speechInterim && speechActivity?.field === 'issue'
      ? draftIssue
        ? `${draftIssue} ${speechInterim}`
        : speechInterim
      : draftIssue

  const showTranslationLine = needsEnglishTranslation(displayedText, languageId)

  async function runTranslateNow(text: string, signal?: AbortSignal) {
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
      if (!signal?.aborted) {
        setEnglishTranslation(res.translatedText)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (!signal?.aborted) {
        setTranslationError('Translation unavailable offline. Verify or edit manually.')
      }
    } finally {
      if (!signal?.aborted) setTranslating(false)
    }
  }

  useEffect(() => {
    const clean = displayedText.trim()
    if (!clean || !needsEnglishTranslation(clean, languageId)) {
      setEnglishTranslation('')
      setTranslationError('')
      setTranslating(false)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void runTranslateNow(clean, controller.signal)
    }, 450)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [displayedText, languageId, langOption.code])

  const displayedClarification =
    speechInterim && speechActivity?.field === 'clarification'
      ? draftClarification
        ? `${draftClarification} ${speechInterim}`
        : speechInterim
      : draftClarification

  const aiComplaint = processCivicTranscript({
    transcript: displayedText,
    clarification: displayedClarification.trim(),
    addressStreet: address.street,
    addressCity: address.city,
    photoCount: draftPhotos.length,
    overrideCategory: categoryOverride ?? undefined,
  })
  const category = categoryOverride ?? aiComplaint.category
  const urgency = aiComplaint.urgency
  const urgencyScore = urgency.score
  const urgencyLabel = urgency.label

  function handleMicToggle() {
    if (speechUnavailable) {
      document.getElementById('studio-transcript-input')?.focus()
      onNotify(speechUnavailable)
      return
    }
    onToggleSpeech('issue')
  }

  function handlePlayback() {
    const textToSpeak = displayedText.trim() || langOption.sampleTranscript
    setPlayingSample(true)
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(textToSpeak)
        utterance.lang = langOption.code
        utterance.onend = () => setPlayingSample(false)
        utterance.onerror = () => setPlayingSample(false)
        window.speechSynthesis.speak(utterance)
      } catch {
        globalThis.setTimeout(() => setPlayingSample(false), 1800)
      }
    } else {
      globalThis.setTimeout(() => setPlayingSample(false), 1800)
    }
    onNotify(`Playing ${langOption.name} audio preview.`)
  }

  function handleSubmitTicket() {
    const finalIssue = displayedText.trim()
    if (!finalIssue) {
      document.getElementById('studio-transcript-input')?.focus()
      onNotify('Please speak or type your civic issue description before submitting.')
      return
    }
    const finalLocation = formatFullAddress(address) || 'Bengaluru'
    const finalClarification = displayedClarification.trim()
    onResetSpeech()
    const report = onCreateReport({
      rawTranscript: finalIssue,
      englishTranslation: englishTranslation.trim() || finalIssue,
      title: aiComplaint.generatedTitle,
      aiAssessment: aiComplaint.structuredDescription,
      audioDuration: speechDuration,
      location: finalLocation,
      city: address.city,
      state: address.state,
      coordinates: address.coordinates,
      clarification: finalClarification || undefined,
      languageLabel: `${langOption.nativeName} (${langOption.name})`,
      category,
      urgencyScore,
      photos: draftPhotos,
    })
    onDraftClarificationChange('')
    setCategoryOverride(null)
    setCreatedReport(report)
  }

  function handleResetSession() {
    onResetSpeech()
    onDraftIssueChange('')
    onDraftClarificationChange('')
    onDraftPhotosChange([])
    setCategoryOverride(null)
    onNotify('Voice session cleared.')
  }

  return (
    <div className="flex flex-col w-full pb-space-xl">
      {/* Header Context Bar */}
      <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
              Multilingual Voice & Camera Studio
            </span>
            <span className="text-on-surface-variant font-label-sm text-label-sm">
              {langOption.nativeName} • {langOption.states}
            </span>
          </div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
            Citizen Voice Reporting & Triage
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl mt-1">
            Speak or type in any Indian state language, set your GPS or manual address, attach photos, and submit.
          </p>
        </div>
      </div>

      {/* Main 12-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
        {/* LEFT PANEL (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-space-lg min-w-0">
          {/* Acoustic Recording Stage Card */}
          <div
            id="stage-voice"
            className="bg-surface-container-lowest p-space-md sm:p-space-lg rounded-2xl shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between pb-space-md mb-space-md flex-wrap gap-2">
              <div className="flex items-center gap-2">
                {isRecordingIssue && (
                  <span className="w-3 h-3 rounded-full bg-error animate-ping"></span>
                )}
                <span
                  className={`font-label-md text-label-md px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
                    isRecordingIssue
                      ? 'bg-error-container text-on-error-container font-bold'
                      : isProcessingIssue || isRequestingPerm
                        ? 'bg-tertiary-fixed text-on-tertiary-fixed font-bold'
                        : speechPhase === 'error'
                          ? 'bg-error-container/60 text-error font-semibold'
                          : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {isRecordingIssue
                      ? 'radio_button_checked'
                      : isProcessingIssue
                        ? 'hourglass_top'
                        : 'mic_none'}
                  </span>
                  {isRequestingPerm
                    ? 'Requesting Permission...'
                    : isRecordingIssue
                      ? `Recording • ${langOption.name}`
                      : isProcessingIssue
                        ? 'Processing Speech...'
                        : `Ready • ${langOption.nativeName}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant">Mic:</span>
                <span
                  className={`font-label-sm text-label-sm flex items-center font-semibold gap-0.5 ${
                    speechPermission === 'denied' ? 'text-error' : 'text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {speechPermission === 'denied' ? 'block' : 'check_circle'}
                  </span>
                  {speechUnavailable
                    ? 'Text Fallback'
                    : speechPermission === 'granted'
                      ? 'Granted'
                      : speechPermission === 'denied'
                        ? 'Blocked'
                        : 'Ready'}
                </span>
                <div className="font-headline-sm text-headline-sm text-on-surface tracking-wider ml-2 tabular-nums">
                  {speechDuration}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center py-space-md relative">
              <div className="relative flex items-center justify-center w-44 h-44">
                <div
                  className={`absolute w-36 h-36 rounded-full bg-secondary-container/40 transition-all duration-700 pointer-events-none ${
                    isRecordingIssue ? 'opacity-100 scale-110' : 'opacity-0'
                  }`}
                ></div>
                <div
                  className={`absolute w-44 h-44 rounded-full bg-primary-fixed/25 transition-all duration-1000 pointer-events-none ${
                    isRecordingIssue ? 'opacity-100 scale-105' : 'opacity-0'
                  }`}
                ></div>

                <button
                  type="button"
                  onClick={handleMicToggle}
                  disabled={isProcessingIssue}
                  aria-label={
                    isRecordingIssue
                      ? 'Stop recording'
                      : isProcessingIssue
                        ? 'Processing audio'
                        : 'Start recording'
                  }
                  className={`relative z-10 w-24 h-24 rounded-full text-on-primary shadow-xl flex items-center justify-center transition-all duration-300 transform active:scale-95 focus:outline-none disabled:opacity-75 ${
                    isRecordingIssue
                      ? 'bg-error hover:bg-error/90'
                      : isProcessingIssue
                        ? 'bg-tertiary'
                        : 'bg-primary hover:bg-primary-container'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[42px] leading-none ${
                      isProcessingIssue ? 'animate-spin' : ''
                    }`}
                  >
                    {isProcessingIssue ? 'progress_activity' : isRecordingIssue ? 'stop' : 'mic'}
                  </span>
                </button>
              </div>

              <p className="mt-space-sm font-headline-sm text-headline-sm text-on-surface text-center">
                {isProcessingIssue
                  ? 'Processing captured audio...'
                  : isRecordingIssue
                    ? `Recording in ${langOption.nativeName}...`
                    : langOption.id === 'en-IN'
                      ? 'Tap & speak your civic grievance'
                      : `${langOption.tapPrompt} • Speak your grievance`}
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant text-center max-w-md mt-1">
                {speechStatus || `Active State Language: ${langOption.nativeName} (${langOption.name}) — ${langOption.states}`}
              </p>

              {(speechTone === 'error' || speechPhase === 'ready' || hasRecordedAudio) && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRetryRecording('issue')}
                    className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-sm text-label-sm font-semibold flex items-center gap-1 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]">refresh</span>
                    <span>Retry Recording</span>
                  </button>
                  {hasRecordedAudio && (
                    <button
                      type="button"
                      onClick={() => void onRetryTranscription()}
                      className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold transition-colors"
                    >
                      Reprocess Audio
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="w-full bg-surface-container-low rounded-xl p-space-md mt-space-sm flex flex-col gap-3">
              <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm flex-wrap gap-1">
                <span className="flex items-center gap-1 font-semibold text-primary">
                  <span className="material-symbols-outlined text-[16px]">graphic_eq</span>
                  <span>
                    {isRecordingIssue
                      ? 'Live Microphone Frequency Spectrum'
                      : isProcessingIssue
                        ? 'Finalizing Audio Buffer...'
                        : 'Input Spectrum Monitor'}
                  </span>
                </span>
                <span className="font-mono text-[11px]">
                  {langOption.code} • {lastTranscription ? `${lastTranscription.metadata.audioBytes} B` : 'Ready'}
                </span>
              </div>

              <div className="h-14 flex items-center justify-between gap-1 px-2 pt-2">
                {speechWaveform.map((height, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-100 ${
                      isRecordingIssue ? 'bg-primary' : 'bg-primary/40'
                    }`}
                    style={{ height: `${height}px` }}
                  ></div>
                ))}
              </div>
            </div>
          </div>

          {/* Printed Transcription Card */}
          <div className="bg-surface-container-lowest p-space-md sm:p-space-lg rounded-2xl shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">translate</span>
                <h2 className="font-headline-md text-headline-md text-on-surface">
                  Printed Transcript & Category
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-bold flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">language</span>
                {langOption.nativeName} ({langOption.name})
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Issue category">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryOverride(cat)}
                  className={`px-3 py-1.5 rounded-lg font-label-sm text-label-sm font-semibold transition-colors ${
                    category === cat
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="p-space-md rounded-xl bg-surface-container-low flex flex-col gap-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant font-bold uppercase tracking-wide">
                  Printed Speech / Text Output ({langOption.nativeName})
                </span>
                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSpeech()
                      onDraftIssueChange(langOption.sampleTranscript)
                      onNotify(`Inserted ${langOption.name} sample text.`)
                    }}
                    className="text-tertiary hover:underline font-label-sm text-label-sm font-semibold"
                  >
                    Insert {langOption.nativeName} Sample
                  </button>
                  {displayedText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => void runTranslateNow(displayedText)}
                      disabled={translating}
                      className="text-secondary hover:underline font-label-sm text-label-sm flex items-center gap-1 font-semibold disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[16px]">translate</span>
                      {translating ? 'Translating...' : 'Translate to English'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePlayback}
                    className="text-primary hover:text-primary-container font-label-sm text-label-sm flex items-center gap-1 font-semibold"
                  >
                    <span className="material-symbols-outlined text-[16px]">volume_up</span>
                    {playingSample ? 'Speaking...' : 'Read Aloud'}
                  </button>
                </div>
              </div>

              <p
                className={`font-body-md text-body-md transition-colors min-h-[2.25rem] ${
                  displayedText.trim()
                    ? playingSample
                      ? 'text-primary font-medium'
                      : 'text-on-surface'
                    : 'text-outline italic'
                }`}
              >
                {displayedText.trim()
                  ? displayedText
                  : `Your spoken or typed words in ${langOption.nativeName} (${langOption.name}) will print here...`}
              </p>

              {(showTranslationLine || englishTranslation || translating || translationError) &&
                displayedText.trim().length > 0 && (
                  <div className="pt-2 border-t border-surface-container flex flex-col gap-0.5">
                    <span className="font-label-sm text-[11px] font-bold text-primary uppercase tracking-wider">
                      English Translation
                    </span>
                    <p
                      aria-live="polite"
                      className={`font-body-sm text-body-sm ${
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
            </div>

            <div className="flex flex-col gap-2 pt-space-xs">
              <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm">
                <label htmlFor="studio-transcript-input">
                  Type directly or edit the printed transcript:
                </label>
                {displayedText && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetSpeech()
                      onDraftIssueChange('')
                    }}
                    className="text-primary font-semibold hover:underline"
                  >
                    Clear Text
                  </button>
                )}
              </div>
              <textarea
                id="studio-transcript-input"
                rows={3}
                value={displayedText}
                onChange={(e) => {
                  if (speechActivity?.field === 'issue') onResetSpeech()
                  onDraftIssueChange(e.target.value)
                }}
                placeholder={`Type or dictate in ${langOption.nativeName}...`}
                className="w-full p-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary resize-y"
              />
            </div>

            {displayedText.trim().length > 0 && (
              <div className="p-space-md rounded-xl bg-surface-container-low/80 ring-1 ring-outline-variant/40 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-label-sm text-label-sm font-bold text-primary uppercase tracking-wider flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                    Structured AI Complaint Extraction
                  </span>
                  <span className="font-label-sm text-[11px] text-on-surface-variant">
                    Auto-Category: <strong>{aiComplaint.category}</strong>
                  </span>
                </div>

                <div>
                  <div className="font-label-sm text-[11px] text-on-surface-variant">
                    Generated Title
                  </div>
                  <div className="font-label-md text-label-md font-bold text-on-surface">
                    {aiComplaint.generatedTitle}
                  </div>
                </div>

                <div className="font-body-sm text-body-sm text-on-surface-variant">
                  {aiComplaint.structuredDescription}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {aiComplaint.locationMentions.map((loc) => (
                    <span
                      key={loc}
                      className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-[11px] font-semibold"
                    >
                      Location: {loc}
                    </span>
                  ))}
                  {aiComplaint.severityIndicators.map((sev) => (
                    <span
                      key={sev}
                      className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-[11px] font-semibold"
                    >
                      {sev}
                    </span>
                  ))}
                </div>

                {aiComplaint.missingInformation.length > 0 && (
                  <div className="pt-1 text-[11px] text-on-surface-variant">
                    <strong className="text-on-surface">Missing / Optional Info: </strong>
                    {aiComplaint.missingInformation.join(' • ')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Clarification Card */}
          <div
            id="ai-clarification-card"
            className="bg-surface-container-lowest p-space-md sm:p-space-lg rounded-2xl shadow-sm flex flex-col gap-space-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">assistant</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface">
                    Landmark & Carriageway Clarification
                  </h3>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">
                    Helps field crews reach the exact spot faster
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-label-sm font-semibold">
                {displayedClarification.trim() ? 'Added' : 'Optional'}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {aiComplaint.clarificationQuestion && (
                <div className="p-2.5 rounded-xl bg-secondary-container/35 text-on-secondary-container font-body-sm text-body-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">help</span>
                  <span>
                    <strong>AI Clarification Prompt:</strong> {aiComplaint.clarificationQuestion}
                  </span>
                </div>
              )}
              <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
                Quick Presets or Type/Speak Your Own:
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  'Opposite Metro Station Gate 2, westbound',
                  'Near main bus stop / traffic signal',
                  'Left two-wheeler lane, near footpath',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onDraftClarificationChange(preset)}
                    className={`px-3 py-2 rounded-xl font-label-md text-label-md transition-all ${
                      displayedClarification === preset
                        ? 'bg-primary text-on-primary font-semibold shadow-sm'
                        : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 mt-1">
                <input
                  type="text"
                  aria-label="Landmark or carriageway clarification"
                  value={displayedClarification}
                  onChange={(e) => {
                    if (speechActivity?.field === 'clarification') onResetSpeech()
                    onDraftClarificationChange(e.target.value)
                  }}
                  placeholder="Add shop name, pillar number, or lane side..."
                  className="flex-1 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {!speechUnavailable && (
                  <button
                    type="button"
                    onClick={() => onToggleSpeech('clarification')}
                    className={`px-3 py-2 rounded-lg font-label-sm text-label-sm font-semibold flex items-center gap-1 ${
                      isListeningClarification
                        ? 'bg-error text-on-error'
                        : 'bg-surface-container text-primary hover:bg-surface-container-high'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {isListeningClarification ? 'stop' : 'mic'}
                    </span>
                    <span>{isListeningClarification ? 'Stop' : 'Speak'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-space-lg min-w-0">
          <div id="stage-spatial">
            <LocationAddressControl
              address={address}
              onAddressChange={onAddressChange}
              onNotify={onNotify}
              onVoiceLocationClick={speechUnavailable ? undefined : () => onToggleSpeech('location')}
              isListeningLocation={speechActivity?.field === 'location'}
            />
          </div>

          <div
            id="stage-photo"
            className="bg-surface-container-lowest p-space-md sm:p-space-lg rounded-2xl shadow-sm flex flex-col gap-space-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">photo_camera</span>
                <h3 className="font-headline-sm text-headline-sm text-on-surface">
                  Photo Evidence
                </h3>
              </div>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {draftPhotos.length} {draftPhotos.length === 1 ? 'Image' : 'Images'} Attached
              </span>
            </div>

            <PhotoCaptureControl
              photos={draftPhotos}
              onChange={onDraftPhotosChange}
              onNotify={onNotify}
            />

            {/* Urgency Triage Metric */}
            <div className="p-space-md rounded-xl bg-surface-container-low flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-label-md text-label-md font-bold text-on-surface">
                  Calculated Urgency Index
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm font-bold ${
                    urgencyScore >= 88
                      ? 'bg-error-container text-on-error-container'
                      : urgencyScore >= 70
                        ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                        : urgencyScore >= 40
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-variant text-on-surface-variant'
                  }`}
                >
                  {urgencyScore === 0
                    ? 'Awaiting Description'
                    : `Score: ${urgencyScore} / 100 (${urgencyLabel})`}
                </span>
              </div>
              <div className="w-full bg-surface-variant h-2.5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    urgencyScore >= 88
                      ? 'bg-error'
                      : urgencyScore >= 70
                        ? 'bg-tertiary'
                        : 'bg-primary'
                  }`}
                  style={{ width: `${urgencyScore}%` }}
                ></div>
              </div>
              <div className="grid grid-cols-3 gap-1 pt-1 text-center font-label-sm text-label-sm text-on-surface-variant">
                <div className="p-1 rounded bg-surface-container-lowest">
                  <span className="text-primary font-bold block truncate">{category}</span> Category
                </div>
                <div className="p-1 rounded bg-surface-container-lowest">
                  <span
                    className={`font-bold block ${
                      urgencyScore >= 88
                        ? 'text-error'
                        : urgencyScore >= 70
                          ? 'text-tertiary'
                          : 'text-primary'
                    }`}
                  >
                    {urgencyLabel}
                  </span>{' '}
                  Risk Tier
                </div>
                <div className="p-1 rounded bg-surface-container-lowest">
                  <span className="text-on-surface font-bold block">{urgency.sla}</span> SLA Target
                </div>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {urgency.factors.map((factor, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-surface-container-lowest text-on-surface-variant font-label-sm text-[11px]"
                  >
                    {factor}
                  </span>
                ))}
              </div>
            </div>

            <div id="stage-submit" className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={handleSubmitTicket}
                className="w-full py-3.5 px-4 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg font-bold shadow-md hover:bg-primary-container transition-all flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[20px]">send</span>
                Submit Civic Report
              </button>
              <button
                type="button"
                onClick={handleResetSession}
                className="w-full py-2.5 px-4 rounded-xl bg-transparent hover:bg-surface-container text-on-surface-variant font-label-sm text-label-sm transition-colors text-center"
              >
                Clear & Reset Session
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Ticket Success Modal */}
      {createdReport && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreatedReport(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ticket-submitted-title"
            className="bg-surface-container-lowest rounded-2xl max-w-lg w-full p-space-lg shadow-2xl flex flex-col gap-space-md animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-space-sm">
              <div
                id="ticket-submitted-title"
                className="flex items-center gap-2 text-primary font-headline-sm text-headline-sm font-bold"
              >
                <span className="material-symbols-outlined text-[28px]">task_alt</span>
                Grievance Submitted
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCreatedReport(null)}
                className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-variant flex items-center justify-center text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-space-md rounded-xl bg-surface-container-low flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  Ticket Reference ID:
                </span>
                <span className="font-mono font-bold text-primary text-body-md">
                  #{createdReport.id}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  Triage Routing:
                </span>
                <span className="font-label-sm text-label-sm font-semibold text-on-surface text-right">
                  {createdReport.ward}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  Language:
                </span>
                <span className="font-label-sm text-label-sm font-semibold text-secondary text-right">
                  {createdReport.languageLabel}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pl-2">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase font-bold tracking-wider">
                Audit Trail
              </span>
              {createdReport.timeline.map((step, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center font-label-sm text-label-sm shrink-0 ${
                      step.state === 'done'
                        ? 'bg-primary text-on-primary'
                        : 'bg-primary-fixed text-primary'
                    }`}
                  >
                    {step.state === 'done' ? '✓' : '●'}
                  </div>
                  <div>
                    <div className="font-label-sm text-label-sm font-bold text-on-surface">
                      {step.title}
                    </div>
                    <div className="font-label-sm text-label-sm text-on-surface-variant">
                      {step.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-space-xs">
              <button
                type="button"
                onClick={() => {
                  setCreatedReport(null)
                  onBackHome()
                }}
                className="px-4 py-2 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-variant transition-colors"
              >
                Back to Citizen Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = createdReport.id
                  setCreatedReport(null)
                  onTrackReport(id)
                }}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-bold hover:bg-primary-container transition-colors flex items-center gap-1.5"
              >
                <span>Track My Report</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
