import { useCallback, useEffect, useRef, useState } from 'react'
import { AdminAuthGate } from './components/AdminAuthGate.tsx'
import { CitizenAuthModal } from './components/CitizenAuthModal.tsx'
import { CitizenProfileModal } from './components/CitizenProfileModal.tsx'
import { formatFullAddress } from './components/LocationAddressControl.tsx'
import type { StructuredAddress } from './components/LocationAddressControl.tsx'
import { CitizenHeader, PrototypeFooter } from './components/ShellNav.tsx'
import {
  loadAdminSession,
  loadCitizenSession,
  saveAdminSession,
  saveCitizenSession,
} from './data/authStore.ts'
import type { CitizenUser } from './data/authStore.ts'
import { getLanguageOption } from './data/indianLanguages.ts'
import {
  ADVISORIES_KEY,
  CUSTOM_REPORTS_KEY,
  createNewCivicReport,
  loadAllReports,
  loadWardAdvisories,
  saveCustomReports,
  saveWardAdvisories,
} from './data/reportsStore.ts'
import type { AppRoute, CivicReport, WardAdvisory } from './data/reportsStore.ts'
import { processCivicTranscript } from './services/civicAiProcessor.ts'
import { useSpeechRecognition } from './useSpeechRecognition.ts'
import type { SpeechField } from './useSpeechRecognition.ts'
import { AuthorityDashboardView } from './views/AuthorityDashboardView.tsx'
import { CitizenPortalView } from './views/CitizenPortalView.tsx'
import { TrackReportsView } from './views/TrackReportsView.tsx'
import { VoiceReportStudioView } from './views/VoiceReportStudioView.tsx'

function getInitialRoute(): AppRoute {
  const hash = window.location.hash.replace('#', '')
  if (
    hash === 'citizen-portal' ||
    hash === 'voice-report' ||
    hash === 'track-reports' ||
    hash === 'overview'
  ) {
    return hash
  }
  return 'citizen-portal'
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute)
  const [adminOfficer, setAdminOfficer] = useState<string | null>(loadAdminSession)
  const [citizenUser, setCitizenUser] = useState<CitizenUser | null>(loadCitizenSession)
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup' | null>(null)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [reports, setReports] = useState<CivicReport[]>(loadAllReports)
  const [advisories, setAdvisories] = useState<WardAdvisory[]>(loadWardAdvisories)
  const [selectedReportId, setSelectedReportId] = useState<string>(
    () => loadAllReports()[0]?.id ?? 'NV-8821',
  )
  const [languageId, setLanguageId] = useState<string>('en-IN')
  const [address, setAddress] = useState<StructuredAddress>({
    street: '100 Feet Rd, HAL 2nd Stage',
    area: 'Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    coordinates: '12.9784° N, 77.6408° E',
  })
  const [draftIssue, setDraftIssue] = useState('')
  const [draftClarification, setDraftClarification] = useState('')
  const [draftPhotos, setDraftPhotos] = useState<string[]>([])
  const [noteDraft, setNoteDraft] = useState('')
  const [openLocationEditorSignal, setOpenLocationEditorSignal] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimeout = useRef<number | null>(null)

  const currentLang = getLanguageOption(languageId)

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimeout.current) window.clearTimeout(toastTimeout.current)
    toastTimeout.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const speech = useSpeechRecognition((field, text, result) => {
    if (field === 'issue') {
      setDraftIssue((prev) => (prev && !/\s$/.test(prev) ? `${prev} ${text}` : prev + text))
      showToast(
        result
          ? `Transcribed ${currentLang.nativeName} via ${result.metadata.providerName}.`
          : `Printed ${currentLang.nativeName} speech into transcript.`,
      )
    } else if (field === 'location') {
      setAddress((prev) => ({ ...prev, street: text }))
      showToast('Street/landmark updated via voice.')
    } else if (field === 'clarification') {
      setDraftClarification((prev) => (prev && !/\s$/.test(prev) ? `${prev} ${text}` : prev + text))
      showToast('Clarification updated via voice.')
    } else if (field === 'note') {
      setNoteDraft((prev) => (prev && !/\s$/.test(prev) ? `${prev} ${text}` : prev + text))
      showToast('Follow-up note dictated.')
    }
  })

  function handleRetrySpeech(field: SpeechField) {
    speech.retryRecording(field, currentLang.code)
  }

  function syncAddressFromUser(user: CitizenUser) {
    setAddress((prev) => {
      const cityChanged =
        user.city.trim().length > 0 &&
        user.city.trim().toLowerCase() !== prev.city.trim().toLowerCase()
      if (cityChanged) {
        return {
          street: '',
          area: '',
          city: user.city.trim(),
          state: user.state.trim() || prev.state,
          pincode: '',
          coordinates: 'Manual Address',
        }
      }
      return {
        ...prev,
        city: user.city || prev.city,
        state: user.state || prev.state,
      }
    })
  }

  useEffect(() => {
    const onHashChange = () => setRoute(getInitialRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Cross-tab storage synchronization
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CUSTOM_REPORTS_KEY) {
        setReports(loadAllReports())
      } else if (e.key === ADVISORIES_KEY) {
        setAdvisories(loadWardAdvisories())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  function navigateTo(next: AppRoute) {
    speech.resetSpeech()
    setRoute(next)
    window.location.hash = next
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleLanguageChange(nextLangId: string) {
    speech.resetSpeech()
    setLanguageId(nextLangId)
    const option = getLanguageOption(nextLangId)
    showToast(`Language set to ${option.nativeName} (${option.name})`)
  }

  function handleToggleSpeech(field: SpeechField) {
    speech.toggleSpeech(field, currentLang.code)
  }

  function updateReports(updater: (prev: CivicReport[]) => CivicReport[]): boolean {
    let savedOk = true
    setReports((prev) => {
      const next = updater(prev)
      savedOk = saveCustomReports(next)
      if (!savedOk) {
        showToast('Browser storage quota is full. Older photos may not persist after reload.')
      }
      return next
    })
    return savedOk
  }

  function handleCreateReport(params: {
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
  }) {
    const ai = processCivicTranscript({
      transcript: params.rawTranscript,
      clarification: params.clarification,
      addressStreet: address.street,
      addressCity: params.city ?? address.city,
      photoCount: params.photos?.length ?? 0,
      overrideCategory: params.category,
    })
    const meta = speech.lastTranscription?.metadata
    const baseReport = createNewCivicReport({
      ...params,
      title: params.title ?? ai.generatedTitle,
      aiAssessment: params.aiAssessment ?? ai.structuredDescription,
      category: params.category ?? ai.category,
      urgencyScore: params.urgencyScore ?? ai.urgency.score,
      audioDuration: params.audioDuration ?? (meta ? speech.formattedDuration : '00:00'),
      confidence:
        params.confidence ??
        (typeof meta?.confidence === 'number' ? `${Math.round(meta.confidence * 100)}%` : 'Manual'),
    })
    const enrichedReport: CivicReport = {
      ...baseReport,
      source: citizenUser ? `Citizen (${citizenUser.fullName})` : baseReport.source,
    }
    const persisted = updateReports((prev) => [enrichedReport, ...prev])
    setSelectedReportId(enrichedReport.id)
    setDraftIssue('')
    setDraftPhotos([])
    if (persisted) {
      showToast(`Report #${enrichedReport.id} submitted and saved.`)
    }
    return enrichedReport
  }

  function handleQuickCitizenSubmit(
    issue: string,
    loc: string,
    photos: string[],
    englishTranslation?: string,
  ) {
    const ai = processCivicTranscript({
      transcript: issue,
      addressStreet: address.street,
      addressCity: address.city,
      photoCount: photos.length,
    })
    const report = handleCreateReport({
      rawTranscript: issue,
      englishTranslation: englishTranslation ?? issue,
      title: ai.generatedTitle,
      aiAssessment: ai.structuredDescription,
      location: loc,
      city: address.city,
      state: address.state,
      coordinates: address.coordinates,
      languageLabel: `${currentLang.nativeName} (${currentLang.name})`,
      category: ai.category,
      urgencyScore: ai.urgency.score,
      photos,
    })
    setSelectedReportId(report.id)
    navigateTo('track-reports')
  }

  function handleDispatchReport(id: string) {
    updateReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              dispatched: true,
              status: r.status === 'submitted' || r.status === 'acknowledged' ? 'in-progress' : r.status,
              statusLabel: r.status === 'resolved' ? r.statusLabel : 'Crew Dispatched',
              dispatchUpdate: 'Rapid Response Crew Dispatched from Control Room.',
              timeline: [
                ...r.timeline,
                {
                  title: 'Crew Dispatched by Ward Superintendent',
                  timestamp: 'Just now',
                  description: 'Field repair unit assigned via Authority Console.',
                  state: 'active',
                },
              ],
            }
          : r,
      ),
    )
    showToast(`Crew dispatched for #${id}.`)
  }

  function handleResolveReport(id: string) {
    updateReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'resolved',
              statusLabel: 'Resolved',
              dispatchUpdate: 'Issue rectified and verified by Ward Officer.',
              eta: 'Completed',
              timeline: [
                ...r.timeline.map((t) => ({ ...t, state: 'done' as const })),
                {
                  title: 'Resolved & Closed by Ward Officer',
                  timestamp: 'Just now',
                  description: 'Physical rectification confirmed and ticket closed.',
                  state: 'done',
                },
              ],
            }
          : r,
      ),
    )
    showToast(`Report #${id} marked as Resolved.`)
  }

  function handleWithdrawReport(id: string) {
    updateReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'rejected',
              statusLabel: 'Withdrawn',
              dispatchUpdate: 'Withdrawn by citizen.',
            }
          : r,
      ),
    )
    showToast(`Report #${id} withdrawn.`)
  }

  function handleAddNote(id: string, note: string) {
    updateReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              timeline: [
                ...r.timeline,
                {
                  title: 'Citizen Follow-up Note Added',
                  timestamp: 'Just now',
                  description: note,
                  state: 'done',
                },
              ],
            }
          : r,
      ),
    )
    showToast(`Follow-up note attached to #${id}.`)
  }

  function handleUpdateReportPhotos(id: string, photos: string[]) {
    updateReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              photos,
              photoUrl: photos[0] ?? '',
              photoId: photos.length ? `#EVD-${id.slice(-4)}` : '',
            }
          : r,
      ),
    )
  }

  function handlePublishAdvisory(title: string, message: string) {
    const newAdv: WardAdvisory = {
      id: `ADV-${Date.now()}`,
      title,
      message,
      createdAt: new Date().toISOString(),
    }
    const next = [newAdv, ...advisories].slice(0, 5)
    setAdvisories(next)
    saveWardAdvisories(next)
    showToast('Ward advisory published to Citizen Portal.')
  }

  if (route === 'overview') {
    if (!adminOfficer) {
      return (
        <AdminAuthGate
          onAuthenticate={(officer) => {
            saveAdminSession(officer)
            setAdminOfficer(officer)
            showToast(`Signed in as ${officer}`)
          }}
          onBackToCitizen={() => navigateTo('citizen-portal')}
        />
      )
    }

    return (
      <>
        <AuthorityDashboardView
          reports={reports}
          officerName={adminOfficer}
          languageId={languageId}
          onLanguageChange={handleLanguageChange}
          address={address}
          onAddressChange={setAddress}
          onNavigate={navigateTo}
          onSignOut={() => {
            saveAdminSession(null)
            setAdminOfficer(null)
            navigateTo('citizen-portal')
            showToast('Signed out of Authority Console.')
          }}
          onDispatchReport={handleDispatchReport}
          onResolveReport={handleResolveReport}
          onPublishAdvisory={handlePublishAdvisory}
          onNotify={showToast}
        />
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 transition-all duration-300 pointer-events-none ${
            toast ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
          }`}
        >
          <div className="bg-inverse-surface text-inverse-on-surface px-space-md py-space-sm rounded-lg shadow-xl flex items-center gap-space-sm font-label-md text-label-md max-w-sm">
            <span className="material-symbols-outlined text-inverse-primary text-[20px] shrink-0">
              check_circle
            </span>
            <span>{toast}</span>
          </div>
        </div>
      </>
    )
  }

  const headerLocationLabel =
    address.street || formatFullAddress(address) || 'Add Location'

  return (
    <>
      <div className="min-h-screen flex flex-col bg-surface">
        <CitizenHeader
          activeRoute={route}
          onNavigate={navigateTo}
          languageId={languageId}
          onLanguageChange={handleLanguageChange}
          locationLabel={headerLocationLabel}
          reports={reports}
          advisories={advisories}
          citizenUser={citizenUser}
          onOpenAuthModal={(mode) => setAuthModalMode(mode)}
          onOpenProfileModal={() => setProfileModalOpen(true)}
          onSignOutCitizen={() => {
            saveCitizenSession(null)
            setCitizenUser(null)
            showToast('Signed out of your citizen account.')
          }}
          onSelectReport={(id) => {
            setSelectedReportId(id)
            navigateTo('track-reports')
          }}
          onOpenLocationEdit={() => {
            navigateTo('citizen-portal')
            setOpenLocationEditorSignal((n) => n + 1)
          }}
        />
        <main className="flex-1 w-full pt-space-lg bg-surface">
          <div className="max-w-7xl mx-auto px-gutter-desktop">
            {route === 'citizen-portal' && (
              <CitizenPortalView
                reports={reports}
                address={address}
                onAddressChange={setAddress}
                languageId={languageId}
                speechPhase={speech.phase}
                speechActivity={speech.activity}
                speechStatus={speech.status}
                speechInterim={speech.interimText}
                speechTone={speech.tone}
                speechUnavailable={speech.unavailable}
                speechWaveform={speech.waveform}
                speechDuration={speech.formattedDuration}
                speechPermission={speech.permissionState}
                lastTranscription={speech.lastTranscription}
                hasRecordedAudio={speech.hasRecordedAudio}
                onToggleSpeech={handleToggleSpeech}
                onRetryRecording={handleRetrySpeech}
                onRetryTranscription={speech.retryLastAudio}
                onResetSpeech={speech.resetSpeech}
                draftIssue={draftIssue}
                onDraftIssueChange={setDraftIssue}
                draftPhotos={draftPhotos}
                onDraftPhotosChange={setDraftPhotos}
                onSubmitQuickReport={handleQuickCitizenSubmit}
                onOpenVoiceStudio={() => navigateTo('voice-report')}
                onViewAllReports={() => navigateTo('track-reports')}
                onSelectReport={(id) => {
                  setSelectedReportId(id)
                  navigateTo('track-reports')
                }}
                onNotify={showToast}
                openLocationEditorSignal={openLocationEditorSignal}
              />
            )}

            {route === 'voice-report' && (
              <VoiceReportStudioView
                address={address}
                onAddressChange={setAddress}
                languageId={languageId}
                speechPhase={speech.phase}
                speechActivity={speech.activity}
                speechStatus={speech.status}
                speechInterim={speech.interimText}
                speechTone={speech.tone}
                speechUnavailable={speech.unavailable}
                speechWaveform={speech.waveform}
                speechDuration={speech.formattedDuration}
                speechPermission={speech.permissionState}
                lastTranscription={speech.lastTranscription}
                hasRecordedAudio={speech.hasRecordedAudio}
                onToggleSpeech={handleToggleSpeech}
                onRetryRecording={handleRetrySpeech}
                onRetryTranscription={speech.retryLastAudio}
                onResetSpeech={speech.resetSpeech}
                draftIssue={draftIssue}
                onDraftIssueChange={setDraftIssue}
                draftClarification={draftClarification}
                onDraftClarificationChange={setDraftClarification}
                draftPhotos={draftPhotos}
                onDraftPhotosChange={setDraftPhotos}
                onCreateReport={handleCreateReport}
                onTrackReport={(id) => {
                  setSelectedReportId(id)
                  navigateTo('track-reports')
                }}
                onBackHome={() => navigateTo('citizen-portal')}
                onNotify={showToast}
              />
            )}

            {route === 'track-reports' && (
              <TrackReportsView
                reports={reports}
                selectedId={selectedReportId}
                onSelectId={setSelectedReportId}
                onNewVoiceReport={() => navigateTo('voice-report')}
                onWithdrawReport={handleWithdrawReport}
                onAddNote={handleAddNote}
                onUpdateReportPhotos={handleUpdateReportPhotos}
                speechActivity={speech.activity}
                speechUnavailable={speech.unavailable}
                onToggleSpeech={handleToggleSpeech}
                onResetSpeech={speech.resetSpeech}
                noteDraft={noteDraft}
                onNoteDraftChange={setNoteDraft}
                onNotify={showToast}
              />
            )}
          </div>
        </main>
        <PrototypeFooter />
      </div>

      {authModalMode && (
        <CitizenAuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={(user, isNew) => {
            setCitizenUser(user)
            setAuthModalMode(null)
            syncAddressFromUser(user)
            showToast(
              isNew
                ? `Welcome, ${user.fullName}! Your citizen account is ready.`
                : `Welcome back, ${user.fullName}!`,
            )
          }}
          onAdminSuccess={(officer) => {
            saveAdminSession(officer)
            setAdminOfficer(officer)
            setAuthModalMode(null)
            navigateTo('overview')
            showToast(`Signed in as ${officer}`)
          }}
        />
      )}

      {profileModalOpen && citizenUser && (
        <CitizenProfileModal
          user={citizenUser}
          onClose={() => setProfileModalOpen(false)}
          onUpdated={(updated) => {
            setCitizenUser(updated)
            setProfileModalOpen(false)
            syncAddressFromUser(updated)
            showToast('Profile information updated.')
          }}
        />
      )}

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 right-6 z-50 transition-all duration-300 pointer-events-none ${
          toast ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
        }`}
      >
        <div className="bg-inverse-surface text-inverse-on-surface px-space-md py-space-sm rounded-lg shadow-xl flex items-center gap-space-sm font-label-md text-label-md max-w-sm">
          <span className="material-symbols-outlined text-inverse-primary text-[20px] shrink-0">
            check_circle
          </span>
          <span>{toast}</span>
        </div>
      </div>
    </>
  )
}
