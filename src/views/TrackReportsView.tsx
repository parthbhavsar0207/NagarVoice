import { useEffect, useState } from 'react'
import { PhotoCaptureControl } from '../components/PhotoCaptureControl.tsx'
import { SafeImage } from '../components/ShellNav.tsx'
import { DynamicMapPreview } from '../components/DynamicMapPreview.tsx'
import type { CivicReport, ReportStatus } from '../data/reportsStore.ts'
import type { SpeechActivity, SpeechField } from '../useSpeechRecognition.ts'
import { downloadCsvFile } from '../utils/exportCsv.ts'

const STATUS_TABS: { key: 'all' | ReportStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'rejected', label: 'Withdrawn' },
]

function statusBadgeStyle(status: ReportStatus) {
  switch (status) {
    case 'in-progress':
      return 'bg-secondary-container text-on-secondary-container'
    case 'acknowledged':
      return 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
    case 'resolved':
      return 'bg-secondary-fixed text-on-secondary-fixed-variant'
    case 'submitted':
      return 'bg-primary-fixed text-on-primary-fixed-variant'
    case 'rejected':
      return 'bg-error-container text-on-error-container'
    default:
      return 'bg-surface-variant text-on-surface-variant'
  }
}

export function TrackReportsView({
  reports,
  selectedId,
  onSelectId,
  onNewVoiceReport,
  onWithdrawReport,
  onAddNote,
  onUpdateReportPhotos,
  speechActivity,
  speechUnavailable,
  onToggleSpeech,
  onResetSpeech,
  noteDraft,
  onNoteDraftChange,
  onNotify,
}: {
  reports: CivicReport[]
  selectedId: string
  onSelectId: (id: string) => void
  onNewVoiceReport: () => void
  onWithdrawReport: (id: string) => void
  onAddNote: (id: string, note: string) => void
  onUpdateReportPhotos: (id: string, photos: string[]) => void
  speechActivity: SpeechActivity | null
  speechUnavailable: string
  onToggleSpeech: (field: SpeechField) => void
  onResetSpeech: () => void
  noteDraft: string
  onNoteDraftChange: (text: string) => void
  onNotify: (msg: string) => void
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [isPlayingAudio, setIsPlayingAudio] = useState(false)
  const [audioSeconds, setAudioSeconds] = useState(0)
  const [noteInputOpen, setNoteInputOpen] = useState(false)
  const [photoAttachOpen, setPhotoAttachOpen] = useState(false)
  const [zoomPhotoIndex, setZoomPhotoIndex] = useState<number | null>(null)
  const [withdrawModalId, setWithdrawModalId] = useState<string | null>(null)

  const filteredReports = reports.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter
    const q = searchQuery.trim().toLowerCase()
    const matchesQuery =
      !q ||
      r.id.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.rawTranscript.toLowerCase().includes(q)
    return matchesStatus && matchesQuery
  })

  const selectedReport =
    filteredReports.find((r) => r.id === selectedId) ?? filteredReports[0] ?? null

  const reportPhotos =
    selectedReport?.photos && selectedReport.photos.length > 0
      ? selectedReport.photos
      : selectedReport?.photoUrl
        ? [selectedReport.photoUrl]
        : []

  useEffect(() => {
    if (!isPlayingAudio) return
    const interval = window.setInterval(() => {
      setAudioSeconds((s) => (s >= 16 ? 0 : s + 1))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [isPlayingAudio])

  useEffect(() => {
    setIsPlayingAudio(false)
    setAudioSeconds(0)
    window.speechSynthesis?.cancel()
  }, [selectedReport?.id])

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel()
    }
  }, [])

  useEffect(() => {
    if (zoomPhotoIndex === null && !withdrawModalId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomPhotoIndex(null)
        setWithdrawModalId(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoomPhotoIndex, withdrawModalId])

  function handleToggleAudio() {
    if (!selectedReport) return
    const next = !isPlayingAudio
    setIsPlayingAudio(next)
    if (next) {
      onNotify(`Playing captured audio clip for #${selectedReport.id}`)
      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel()
          const u = new SpeechSynthesisUtterance(selectedReport.rawTranscript)
          u.onend = () => setIsPlayingAudio(false)
          u.onerror = () => setIsPlayingAudio(false)
          window.speechSynthesis.speak(u)
        } catch {
          // Keep timer fallback
        }
      }
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  function handleExportSummary() {
    const ok = downloadCsvFile(
      'nagarvoice-reports-summary.csv',
      ['ReferenceID', 'Title', 'Category', 'Status', 'Location', 'Urgency', 'Transcript'],
      filteredReports.map((r) => [
        r.id,
        r.title,
        r.category,
        r.statusLabel,
        r.location,
        `${r.urgencyScore}/100`,
        r.rawTranscript,
      ]),
    )
    onNotify(
      ok
        ? `Exported ${filteredReports.length} report(s) to CSV.`
        : 'Could not download CSV in this browser.',
    )
  }

  async function handleShareStatus() {
    if (!selectedReport) return
    const shareText = `NagarVoice Civic Report #${selectedReport.id} — ${selectedReport.title} (${selectedReport.location}) | Status: ${selectedReport.statusLabel}`
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Report #${selectedReport.id}`,
          text: shareText,
          url: window.location.href,
        })
        return
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareText)
      onNotify(`Status summary copied for #${selectedReport.id}.`)
    } catch {
      onNotify('Clipboard access was denied. Copy the report ID manually.')
    }
  }

  const isDictatingNote = speechActivity?.field === 'note'

  return (
    <div className="flex flex-col w-full pb-space-xl relative">
      <div className="absolute -top-12 right-12 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute top-80 left-10 w-80 h-80 bg-secondary-container/20 rounded-full blur-2xl pointer-events-none"></div>

      {/* Header Section */}
      <section className="relative z-10 mb-space-lg">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-space-md mb-space-md">
          <div>
            <div className="flex items-center gap-space-xs text-primary font-label-md text-label-md uppercase tracking-wider mb-1">
              <span className="inline-block w-2 h-2 rounded-full bg-primary animate-pulse"></span>
              <span>Citizen Incident Management • NagarVoice</span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
              My Civic Reports & Grievance Tracker
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1 flex flex-wrap items-center gap-2">
              <span>
                Showing <strong className="text-on-surface font-semibold">{reports.length} Reports</strong>
              </span>
              <span className="inline-block w-1 h-1 rounded-full bg-outline-variant"></span>
              <span className="text-tertiary font-label-sm text-label-sm font-medium">
                Multilingual Tracking Active
              </span>
            </p>
          </div>

          <div className="flex items-center gap-space-sm flex-wrap">
            <button
              type="button"
              onClick={handleExportSummary}
              className="flex items-center gap-space-xs px-space-md py-2.5 rounded-lg bg-surface-container-lowest text-primary font-label-lg text-label-lg shadow-sm hover:bg-surface-container transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              <span>Export Summary (CSV)</span>
            </button>
            <button
              type="button"
              onClick={onNewVoiceReport}
              className="flex items-center gap-space-xs px-space-md py-2.5 rounded-lg bg-primary-container text-on-primary font-label-lg text-label-lg shadow-sm hover:opacity-95 transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">mic</span>
              <span>New Voice Report</span>
            </button>
          </div>
        </div>

        {/* Search Bar & Status Filter Ribbon */}
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-space-md">
            <div className="relative flex-1 min-w-0">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                search
              </span>
              <input
                type="text"
                aria-label="Search reports"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by #ID, road, landmark, or category..."
                className="w-full pl-11 pr-4 py-2.5 bg-surface-container-low rounded-lg text-on-surface font-body-sm text-body-sm placeholder:text-outline focus:outline-none focus:bg-surface-container focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0 text-nowrap scrollbar-none">
              {STATUS_TABS.map((tab) => {
                const count =
                  tab.key === 'all'
                    ? reports.length
                    : reports.filter((r) => r.status === tab.key).length
                const active = statusFilter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-lg font-label-sm text-label-sm transition-colors ${
                      active
                        ? 'bg-primary text-on-primary font-semibold'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    } ${count === 0 && !active ? 'opacity-70' : ''}`}
                  >
                    {tab.label} ({count})
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Master-Detail 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-desktop items-start">
        <aside className="lg:col-span-5 flex flex-col gap-space-sm min-w-0">
          <div className="flex items-center justify-between px-1 mb-1">
            <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
              Reports Log ({filteredReports.length})
            </span>
            <span className="font-label-sm text-label-sm text-outline">Synced live</span>
          </div>

          {filteredReports.length === 0 ? (
            <div className="p-space-lg rounded-xl bg-surface-container-lowest text-center text-on-surface-variant font-body-sm text-body-sm shadow-sm">
              No reports match your current filter.
            </div>
          ) : (
            filteredReports.map((report) => {
              const isSelected = selectedReport?.id === report.id
              return (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => onSelectId(report.id)}
                  className={`text-left w-full cursor-pointer p-space-md rounded-xl shadow-sm hover:shadow-md transition-all relative overflow-hidden group ${
                    isSelected
                      ? 'bg-gradient-to-r from-surface-container-lowest to-surface-container-low ring-1 ring-primary/20'
                      : 'bg-surface-container-lowest'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary"></div>
                  )}
                  <div className="flex items-start justify-between gap-space-sm">
                    <div className="flex items-center gap-space-xs flex-wrap">
                      <span
                        className={`font-label-md text-label-md font-bold ${
                          isSelected ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        #{report.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-label-sm text-label-sm font-semibold flex items-center gap-1 ${statusBadgeStyle(
                          report.status,
                        )}`}
                      >
                        {report.status === 'in-progress' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>
                        )}
                        {report.status === 'resolved' && (
                          <span className="material-symbols-outlined text-[14px]">check_circle</span>
                        )}
                        {report.statusLabel}
                      </span>
                    </div>
                    <span className="font-label-sm text-label-sm text-on-surface-variant shrink-0">
                      {report.relativeTime}
                    </span>
                  </div>

                  <h3 className="font-headline-sm text-headline-sm text-on-surface mt-space-xs group-hover:text-primary transition-colors">
                    {report.title}
                  </h3>
                  <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2 mt-1">
                    {report.englishTranslation}
                  </p>

                  <div className="flex items-center justify-between mt-space-md pt-2">
                    <div className="flex items-center gap-1.5 text-on-surface-variant font-label-sm text-label-sm min-w-0">
                      <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                        location_on
                      </span>
                      <span className="truncate">{report.location}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm">
                        {report.category}
                      </span>
                      <span className="material-symbols-outlined text-primary text-[18px]">
                        graphic_eq
                      </span>
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </aside>

        {selectedReport ? (
          <section className="lg:col-span-7 flex flex-col gap-space-md min-w-0">
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-sm">
                <div className="flex items-center gap-space-xs flex-wrap">
                  <span className="px-2.5 py-1 rounded-md bg-secondary-container text-on-secondary-container font-label-md text-label-md font-bold tracking-tight">
                    REPORT #{selectedReport.id}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm font-semibold flex items-center gap-1 ${statusBadgeStyle(
                      selectedReport.status,
                    )}`}
                  >
                    {selectedReport.status === 'in-progress' && (
                      <span className="w-2 h-2 rounded-full bg-primary animate-ping"></span>
                    )}
                    {selectedReport.statusLabel}
                  </span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px] text-outline">schedule</span>
                  {selectedReport.relativeTime}
                </span>
              </div>

              <h2 className="font-headline-md text-headline-md text-on-surface mt-1">
                {selectedReport.title}
              </h2>

              <div className="mt-space-sm p-3.5 rounded-lg bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-space-xs">
                <div className="flex items-center gap-2 text-on-surface font-body-sm text-body-sm">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    engineering
                  </span>
                  <span>
                    <strong>Dispatch Update:</strong> {selectedReport.dispatchUpdate}
                  </span>
                </div>
                <span className="font-label-sm text-label-sm font-semibold text-primary px-2 py-0.5 rounded bg-surface-container-highest whitespace-nowrap self-start sm:self-center">
                  SLA ETA: {selectedReport.eta}
                </span>
              </div>

              <div className="mt-space-md p-space-md rounded-xl bg-surface-container-low flex flex-col md:flex-row items-stretch md:items-center justify-between gap-space-md">
                <div className="flex-1">
                  <div className="flex items-center gap-1.5 font-label-sm text-label-sm text-tertiary font-bold uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[16px]">smart_toy</span>
                    <span>Urgency Assessment</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface mt-1 leading-relaxed">
                    {selectedReport.aiAssessment}
                  </p>
                </div>
                <div className="flex md:flex-col items-center justify-center p-3 rounded-lg bg-surface-container-lowest shadow-sm md:w-36 text-center shrink-0">
                  <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
                    Urgency Index
                  </span>
                  <div className="flex items-baseline gap-1 my-0.5">
                    <span className="font-headline-lg text-headline-lg text-error font-bold leading-none">
                      {selectedReport.urgencyScore}
                    </span>
                    <span className="font-label-md text-label-md text-outline">/100</span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-error-container text-on-error-container font-label-sm text-label-sm font-semibold">
                    {selectedReport.urgencyLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Original Voice Input Card */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <div className="flex items-center justify-between mb-space-sm flex-wrap gap-2">
                <div className="flex items-center gap-space-xs">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[18px]">record_voice_over</span>
                  </div>
                  <div>
                    <h4 className="font-headline-sm text-headline-sm text-on-surface">
                      Original Voice Input
                    </h4>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      Captured via {selectedReport.source} • Confidence: {selectedReport.confidence}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-1 rounded bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm font-medium">
                  {selectedReport.languageLabel}
                </span>
              </div>

              <div className="p-space-md rounded-xl bg-surface-container-low flex flex-col gap-space-sm">
                <div className="flex items-center gap-space-md">
                  <button
                    type="button"
                    onClick={handleToggleAudio}
                    aria-label={isPlayingAudio ? 'Pause audio clip' : 'Play audio clip'}
                    className={`w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all flex-shrink-0 ${
                      isPlayingAudio ? 'scale-105 bg-primary-container' : ''
                    }`}
                  >
                    <span className="material-symbols-outlined text-[24px]">
                      {isPlayingAudio ? 'pause' : 'play_arrow'}
                    </span>
                  </button>

                  <div className="flex-1 flex items-center gap-1 h-10 px-2 bg-surface-container-lowest rounded-lg overflow-hidden">
                    {[12, 24, 32, 16, 36, 20, 28, 12, 32, 40, 24, 16, 28, 20, 8, 24, 12, 32, 16, 8].map(
                      (h, idx) => (
                        <div
                          key={idx}
                          className={`w-1 rounded-full transition-colors ${
                            idx < (isPlayingAudio ? (audioSeconds % 20) + 4 : 7)
                              ? 'bg-primary'
                              : 'bg-outline-variant'
                          }`}
                          style={{ height: `${h}px` }}
                        ></div>
                      ),
                    )}
                  </div>

                  <span className="font-label-sm text-label-sm text-outline font-mono">
                    00:{String(audioSeconds).padStart(2, '0')} / {selectedReport.audioDuration}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-space-sm pt-2">
                  <div className="p-space-sm rounded-lg bg-surface-container-lowest">
                    <div className="font-label-sm text-label-sm text-outline uppercase font-semibold mb-1">
                      Raw Transcript ({selectedReport.languageLabel})
                    </div>
                    <p className="font-body-sm text-body-sm text-on-surface italic">
                      &ldquo;{selectedReport.rawTranscript}&rdquo;
                    </p>
                  </div>
                  <div className="p-space-sm rounded-lg bg-surface-container-lowest">
                    <div className="font-label-sm text-label-sm text-primary uppercase font-semibold mb-1">
                      Standardized Summary
                    </div>
                    <p className="font-body-sm text-body-sm text-on-surface">
                      &ldquo;{selectedReport.englishTranslation}&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Photographic & Geospatial Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-space-xs">
                    <h4 className="font-headline-sm text-headline-sm text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-primary">
                        photo_camera
                      </span>
                      Citizen Evidence
                    </h4>
                    <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm">
                      {reportPhotos.length} {reportPhotos.length === 1 ? 'Image' : 'Images'}
                    </span>
                  </div>
                  <p className="font-label-sm text-label-sm text-outline mb-space-sm">
                    {reportPhotos.length > 0
                      ? 'Attached photographic evidence'
                      : 'No photo attached to this report yet'}
                  </p>
                </div>

                {reportPhotos.length > 0 ? (
                  <div className="relative w-full h-44 rounded-lg overflow-hidden group shadow-inner">
                    <SafeImage
                      src={reportPhotos[0]}
                      alt={selectedReport.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-on-surface/80 via-transparent to-transparent flex items-end p-space-sm">
                      <div className="text-surface font-label-sm text-label-sm flex items-center justify-between w-full">
                        <span>Photo ID: {selectedReport.photoId || '#ATTACHED'}</span>
                        <span className="text-surface-dim font-mono text-[10px]">ATTACHED</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-44 rounded-lg border border-dashed border-outline-variant bg-surface-container-low/70 flex flex-col items-center justify-center p-4 text-center">
                    <span className="material-symbols-outlined text-[30px] text-outline mb-1">
                      no_photography
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      No photo attached. Use Camera / Upload below to add evidence.
                    </span>
                  </div>
                )}

                <div className="mt-space-sm flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setPhotoAttachOpen((v) => !v)}
                    className="font-label-sm text-label-sm text-primary font-semibold hover:underline"
                  >
                    {photoAttachOpen ? 'Close Camera/Upload' : '+ Camera / Upload'}
                  </button>
                  {reportPhotos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setZoomPhotoIndex(0)}
                      className="font-label-sm text-label-sm text-primary font-semibold hover:underline"
                    >
                      Inspect Zoom
                    </button>
                  )}
                </div>

                {photoAttachOpen && (
                  <div className="mt-3 pt-3 border-t border-surface-container">
                    <PhotoCaptureControl
                      photos={reportPhotos}
                      onChange={(nextPhotos) => onUpdateReportPhotos(selectedReport.id, nextPhotos)}
                      onNotify={onNotify}
                      compact
                    />
                  </div>
                )}
              </div>

              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-space-xs">
                    <h4 className="font-headline-sm text-headline-sm text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-primary">
                        pin_drop
                      </span>
                      Geospatial Tagging
                    </h4>
                    <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold truncate max-w-[140px]">
                      {selectedReport.ward.split('•')[0].trim()}
                    </span>
                  </div>
                  <p className="font-label-sm text-label-sm text-on-surface-variant truncate mb-space-sm">
                    {selectedReport.location} ({selectedReport.coordinates})
                  </p>
                </div>

                <DynamicMapPreview
                  coordinates={selectedReport.coordinates}
                  query={selectedReport.location}
                  zoom={15}
                  className="w-full h-44 rounded-lg shadow-inner flex items-center justify-center"
                >
                  <div className="relative z-10 p-2.5 rounded-full bg-primary text-on-primary shadow-lg">
                    <span className="material-symbols-outlined text-[20px]">location_on</span>
                  </div>
                </DynamicMapPreview>

                <div className="mt-space-sm flex items-center justify-between gap-2">
                  <span className="font-label-sm text-label-sm text-outline truncate">
                    <strong>{selectedReport.ward}</strong>
                  </span>
                  <a
                    href={`https://maps.google.com/?q=${encodeURIComponent(selectedReport.location)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-label-sm text-label-sm text-primary font-semibold hover:underline flex items-center gap-0.5 shrink-0"
                  >
                    <span>View Full GIS</span>
                    <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Official Resolution Timeline */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <div className="flex items-center justify-between mb-space-md pb-space-xs">
                <h4 className="font-headline-sm text-headline-sm text-on-surface flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    history_toggle_off
                  </span>
                  Official Civic Action & Audit Trail
                </h4>
                <span className="font-label-sm text-label-sm text-primary font-semibold">
                  {selectedReport.timeline.filter((s) => s.state === 'done').length} /{' '}
                  {selectedReport.timeline.length} Steps Finished
                </span>
              </div>

              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-container-highest">
                {selectedReport.timeline.map((step, idx) => (
                  <div key={idx} className="relative flex items-start gap-space-md">
                    <div
                      className={`absolute -left-[27px] top-1 w-5 h-5 rounded-full flex items-center justify-center ring-4 ring-surface-container-lowest ${
                        step.state === 'done'
                          ? 'bg-primary text-on-primary'
                          : step.state === 'active'
                            ? 'bg-primary text-on-primary animate-pulse'
                            : 'bg-surface-variant text-outline'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[12px] font-bold">
                        {step.state === 'done'
                          ? 'check'
                          : step.state === 'active'
                            ? 'cached'
                            : 'circle'}
                      </span>
                    </div>
                    <div
                      className={`flex-1 p-space-sm rounded-lg ${
                        step.state === 'active'
                          ? 'bg-surface-container'
                          : step.state === 'pending'
                            ? 'bg-surface-container-low/70 opacity-85'
                            : 'bg-surface-container-low'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span
                          className={`font-label-md text-label-md ${
                            step.state === 'active'
                              ? 'text-primary font-bold'
                              : step.state === 'done'
                                ? 'text-on-surface font-semibold'
                                : 'text-on-surface-variant font-medium'
                          }`}
                        >
                          {step.title}
                        </span>
                        <span
                          className={`font-label-sm text-label-sm ${
                            step.state === 'active' ? 'text-primary font-semibold' : 'text-outline'
                          }`}
                        >
                          {step.timestamp}
                        </span>
                      </div>
                      <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                        {step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Citizen Interactivity Dock */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-space-md">
                <div className="flex items-center gap-space-sm w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleShareStatus}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface font-label-md text-label-md font-semibold transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">share</span>
                    <span>Share Status</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoteInputOpen((v) => !v)}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-surface-container-high text-primary hover:bg-surface-container font-label-md text-label-md font-semibold transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">mic_none</span>
                    <span>Add Follow-up Note</span>
                  </button>
                </div>

                {selectedReport.status !== 'rejected' && selectedReport.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={() => setWithdrawModalId(selectedReport.id)}
                    className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-error-container/30 text-error hover:bg-error-container font-label-md text-label-md font-semibold transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">cancel</span>
                    <span>Withdraw Report</span>
                  </button>
                )}
              </div>

              {noteInputOpen && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!noteDraft.trim()) return
                    onResetSpeech()
                    onAddNote(selectedReport.id, noteDraft.trim())
                    onNoteDraftChange('')
                    setNoteInputOpen(false)
                  }}
                  className="flex flex-wrap gap-2 pt-1"
                >
                  <input
                    type="text"
                    aria-label="Follow-up note"
                    value={noteDraft}
                    onChange={(e) => onNoteDraftChange(e.target.value)}
                    placeholder="Type or speak a landmark clarification..."
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {!speechUnavailable && (
                    <button
                      type="button"
                      onClick={() => onToggleSpeech('note')}
                      className={`px-3 py-2 rounded-lg font-label-sm text-label-sm font-semibold flex items-center gap-1 ${
                        isDictatingNote
                          ? 'bg-error text-on-error'
                          : 'bg-surface-container text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {isDictatingNote ? 'stop' : 'mic'}
                      </span>
                      {isDictatingNote ? 'Stop' : 'Speak'}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!noteDraft.trim()}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold disabled:opacity-50"
                  >
                    Attach
                  </button>
                </form>
              )}
            </div>
          </section>
        ) : (
          <section className="lg:col-span-7 bg-surface-container-lowest rounded-xl p-space-xl text-center shadow-sm">
            <p className="font-body-md text-body-md text-on-surface-variant">
              Select a report from the list or clear your search filter to inspect report details.
            </p>
          </section>
        )}
      </div>

      {/* High-Res Photo Modal */}
      {zoomPhotoIndex !== null && selectedReport && reportPhotos.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomPhotoIndex(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="zoom-evidence-title"
            className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full p-space-md shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span id="zoom-evidence-title" className="font-headline-sm text-headline-sm text-on-surface">
                Evidence {selectedReport.photoId || '#ATTACHED'} • #{selectedReport.id}
              </span>
              <button
                type="button"
                aria-label="Close photo preview"
                onClick={() => setZoomPhotoIndex(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <SafeImage
              src={reportPhotos[zoomPhotoIndex] ?? reportPhotos[0]}
              alt={selectedReport.title}
              className="w-full max-h-[60vh] object-cover rounded-xl"
            />
            {reportPhotos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pt-1">
                {reportPhotos.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setZoomPhotoIndex(i)}
                    className={`rounded-lg overflow-hidden ring-2 shrink-0 ${
                      zoomPhotoIndex === i ? 'ring-primary' : 'ring-transparent'
                    }`}
                  >
                    <img src={p} alt={`Angle ${i + 1}`} className="w-16 h-12 object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Withdraw Confirmation Modal */}
      {withdrawModalId && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setWithdrawModalId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdraw-confirm-title"
            className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-2xl space-y-4 animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="withdraw-confirm-title" className="font-headline-sm text-headline-sm text-on-surface">
              Withdraw Report #{withdrawModalId}?
            </h3>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              This will mark your civic grievance as withdrawn and close it from active ward dispatch.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWithdrawModalId(null)}
                className="px-4 py-2 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onWithdrawReport(withdrawModalId)
                  setWithdrawModalId(null)
                }}
                className="px-4 py-2 rounded-xl bg-error text-on-error font-label-md text-label-md font-bold"
              >
                Confirm Withdraw
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
