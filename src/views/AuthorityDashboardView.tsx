import { useEffect, useRef, useState } from 'react'
import { LanguageSelector, SafeImage } from '../components/ShellNav.tsx'
import { DynamicMapPreview } from '../components/DynamicMapPreview.tsx'
import {
  formatFullAddress,
  LocationAddressControl,
  type StructuredAddress,
} from '../components/LocationAddressControl.tsx'
import { AVATAR_URL, LOGO_URL } from '../data/brandAssets.ts'
import type { AppRoute, CivicReport } from '../data/reportsStore.ts'
import { downloadCsvFile } from '../utils/exportCsv.ts'

const INDIAN_STATES_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

type AdminTab = 'overview' | 'complaints-queue' | 'live-map' | 'analytics'

const ALL_CATEGORIES = [
  'Pothole',
  'Drainage & Safety',
  'Waterlogging',
  'Streetlights & Electrics',
  'Obstruction',
  'Traffic Safety',
]

export function AuthorityDashboardView({
  reports,
  officerName,
  languageId,
  onLanguageChange,
  address,
  onAddressChange,
  onNavigate,
  onSignOut,
  onDispatchReport,
  onResolveReport,
  onPublishAdvisory,
  onNotify,
}: {
  reports: CivicReport[]
  officerName: string
  languageId: string
  onLanguageChange: (id: string) => void
  address: StructuredAddress
  onAddressChange: (next: StructuredAddress) => void
  onNavigate: (route: AppRoute) => void
  onSignOut: () => void
  onDispatchReport: (id: string) => void
  onResolveReport: (id: string) => void
  onPublishAdvisory: (title: string, message: string) => void
  onNotify: (msg: string) => void
}) {
  const [adminTab, setAdminTab] = useState<AdminTab>('overview')
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium'>('all')
  const [dateWindow, setDateWindow] = useState<'7d' | '30d' | 'all'>('all')
  const [wardFilter, setWardFilter] = useState<'ward-112' | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [dispatchingIds, setDispatchingIds] = useState<string[]>([])
  const [inspectedReportId, setInspectedReportId] = useState<string | null>(null)
  const [advisoryModalOpen, setAdvisoryModalOpen] = useState(false)
  const [advisoryTitle, setAdvisoryTitle] = useState('Ward 112 Road Maintenance Alert')
  const [advisoryMessage, setAdvisoryMessage] = useState('')
  const [locationModalOpen, setLocationModalOpen] = useState(false)
  const [manualSignal, setManualSignal] = useState(0)

  const dispatchTimersRef = useRef<number[]>([])

  useEffect(() => {
    return () => {
      dispatchTimersRef.current.forEach((id) => window.clearTimeout(id))
      dispatchTimersRef.current = []
      window.speechSynthesis?.cancel()
    }
  }, [])

  useEffect(() => {
    if (!inspectedReportId && !advisoryModalOpen && !locationModalOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedReportId(null)
        setAdvisoryModalOpen(false)
        setLocationModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [inspectedReportId, advisoryModalOpen, locationModalOpen])

  const nowMs = Date.now()
  const scopedReports = reports.filter((r) => {
    if (wardFilter === 'ward-112' && !r.ward.toLowerCase().includes('ward 112')) {
      return false
    }
    if (dateWindow !== 'all') {
      const createdMs = Date.parse(r.createdAt)
      if (Number.isFinite(createdMs)) {
        const maxAgeDays = dateWindow === '7d' ? 7 : 30
        if (nowMs - createdMs > maxAgeDays * 86400_000) return false
      }
    }
    return true
  })

  const criticalCount = scopedReports.filter((r) => r.urgencyScore >= 88).length
  const highCount = scopedReports.filter((r) => r.urgencyScore >= 70 && r.urgencyScore < 88).length
  const resolvedCount = scopedReports.filter((r) => r.status === 'resolved').length
  const activeCount = scopedReports.filter((r) => r.status !== 'resolved' && r.status !== 'rejected').length

  const queueReports = scopedReports.filter((r) => {
    const q = searchQuery.trim().toLowerCase()
    const matchesSearch =
      !q ||
      r.id.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    const matchesSeverity =
      severityFilter === 'all'
        ? true
        : severityFilter === 'critical'
          ? r.urgencyScore >= 88
          : severityFilter === 'high'
            ? r.urgencyScore >= 70 && r.urgencyScore < 88
            : r.urgencyScore < 70
    return matchesSearch && matchesSeverity
  })

  const inspectedReport = inspectedReportId
    ? reports.find((r) => r.id === inspectedReportId) ?? null
    : null

  function handleDispatchClick(report: CivicReport) {
    if (report.dispatched || dispatchingIds.includes(report.id)) return
    setDispatchingIds((prev) => [...prev, report.id])
    const timer = window.setTimeout(() => {
      setDispatchingIds((prev) => prev.filter((id) => id !== report.id))
      onDispatchReport(report.id)
    }, 550)
    dispatchTimersRef.current.push(timer)
  }

  function handlePlayAudio(report: CivicReport) {
    if (playingId === report.id) {
      setPlayingId(null)
      window.speechSynthesis?.cancel()
      return
    }
    setPlayingId(report.id)
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
        const u = new SpeechSynthesisUtterance(report.rawTranscript)
        u.onend = () => setPlayingId(null)
        u.onerror = () => setPlayingId(null)
        window.speechSynthesis.speak(u)
      } catch {
        globalThis.setTimeout(() => setPlayingId(null), 2000)
      }
    } else {
      globalThis.setTimeout(() => setPlayingId(null), 2000)
    }
  }

  function handleExportCsv(filename: string) {
    const ok = downloadCsvFile(
      filename,
      ['ID', 'Title', 'Category', 'Status', 'Location', 'Ward', 'Urgency', 'Language', 'Transcript'],
      queueReports.map((r) => [
        r.id,
        r.title,
        r.category,
        r.statusLabel,
        r.location,
        r.ward,
        `${r.urgencyScore}/100`,
        r.languageLabel,
        r.rawTranscript,
      ]),
    )
    onNotify(
      ok
        ? `Exported ${queueReports.length} records to ${filename}.`
        : 'Could not export CSV in this browser.',
    )
  }

  const categoryCounts = ALL_CATEGORIES.map((cat) => {
    const count = scopedReports.filter((r) => r.category === cat).length
    const pct = scopedReports.length ? Math.round((count / scopedReports.length) * 100) : 0
    return { cat, count, pct }
  }).filter((item) => item.count > 0)

  return (
    <div className="min-h-screen bg-surface flex">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex-col pt-4 pb-6 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="px-space-md mb-space-md flex items-center gap-space-sm">
          <SafeImage
            src={LOGO_URL}
            alt="NagarVoice Logo"
            className="h-8 w-8 rounded-lg object-contain"
            fallback={
              <span className="h-8 w-8 rounded-lg bg-primary text-on-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">graphic_eq</span>
              </span>
            }
          />
          <div className="flex flex-col">
            <span className="font-headline-sm text-headline-sm text-primary tracking-tight">
              NagarVoice
            </span>
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              Authority Console
            </span>
          </div>
        </div>

        <div className="mx-space-md mb-space-md p-space-sm rounded-lg bg-surface-container-high">
          <div className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px] text-primary">verified_user</span>
            <span>Admin Triage Unit</span>
          </div>
          <span className="font-label-md text-label-md text-on-surface block mt-0.5">
            {wardFilter === 'ward-112' ? 'Ward 112 - BBMP' : 'All Municipal Zones'}
          </span>
        </div>

        <nav aria-label="Admin Navigation" className="flex-1 px-space-sm space-y-1">
          {(
            [
              ['overview', 'dashboard', 'Overview'],
              ['complaints-queue', 'inbox', 'Complaints Queue'],
              ['live-map', 'map', 'Live Map'],
              ['analytics', 'analytics', 'Analytics'],
            ] as [AdminTab, string, string][]
          ).map(([key, icon, label]) => {
            const active = adminTab === key
            return (
              <button
                key={key}
                type="button"
                data-admin-tab={key}
                onClick={() => setAdminTab(key)}
                className={`w-full flex items-center gap-space-sm px-space-md py-2.5 transition-colors rounded-lg text-left ${
                  active
                    ? 'bg-primary-container text-on-primary font-bold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface font-label-lg text-label-lg'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">{icon}</span>
                <span>{label}</span>
              </button>
            )
          })}

          <div className="pt-space-md pb-space-xs px-space-md text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
            Session
          </div>
          <button
            type="button"
            onClick={() => onNavigate('citizen-portal')}
            className="w-full flex items-center gap-space-sm px-space-md py-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors font-label-lg text-label-lg text-left"
          >
            <span className="material-symbols-outlined text-[20px]">public</span>
            <span>Citizen Portal</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-space-sm px-space-md py-2 rounded-lg text-error hover:bg-error-container/40 transition-colors font-label-lg text-label-lg text-left"
          >
            <span className="material-symbols-outlined text-[20px]">logout</span>
            <span>Sign Out Admin</span>
          </button>
        </nav>

        <div className="px-space-md pt-space-sm">
          <div className="p-space-sm rounded-lg bg-surface text-center">
            <span className="font-label-sm text-label-sm text-on-surface-variant block">
              AI Audio Models
            </span>
            <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>Whisper + IndicReady
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col">
        <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
          <div className="h-16 px-space-md flex items-center justify-between gap-space-sm">
            <div className="flex items-center gap-space-sm min-w-0">
              <button
                type="button"
                onClick={onSignOut}
                className="lg:hidden px-2.5 py-1 rounded-lg bg-error-container/50 text-error font-label-sm text-label-sm font-bold flex items-center gap-1 shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]">logout</span>
                Sign Out
              </button>
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold shrink-0">
                Admin Authority Mode
              </span>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                title="Change operating state or manual address"
                className="flex items-center gap-1 text-on-surface-variant hover:text-primary font-label-sm text-label-sm bg-surface-container hover:bg-surface-container-high px-2.5 py-1 rounded-full max-w-[200px] sm:max-w-[260px] transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                  location_on
                </span>
                <span className="truncate">
                  {[address.city || address.area, address.state].filter(Boolean).join(', ') ||
                    'Select State / Address'}
                </span>
                <span className="material-symbols-outlined text-[14px] text-outline shrink-0">
                  edit
                </span>
              </button>
            </div>

            <div className="flex items-center gap-space-sm shrink-0">
              <LanguageSelector languageId={languageId} onLanguageChange={onLanguageChange} />

              <button
                type="button"
                onClick={() => onNotify(`${criticalCount} critical incidents in current scope.`)}
                className="relative p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container transition-colors"
                aria-label="Critical alert summary"
              >
                <span className="material-symbols-outlined">notifications</span>
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-error"></span>
              </button>

              <div className="flex items-center gap-space-sm pl-space-xs">
                <div className="hidden sm:flex flex-col text-right">
                  <span className="font-label-sm text-label-sm font-semibold text-on-surface">
                    {officerName}
                  </span>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Ward Superintendent
                  </span>
                </div>
                <SafeImage
                  src={AVATAR_URL}
                  alt="Officer profile"
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-outline-variant"
                />
              </div>
            </div>
          </div>

          <div className="lg:hidden border-t border-surface-container px-space-md py-1.5 flex items-center gap-2 overflow-x-auto bg-surface-container-low">
            {(
              [
                ['overview', 'Overview'],
                ['complaints-queue', 'Queue'],
                ['live-map', 'Map View'],
                ['analytics', 'Metrics'],
              ] as [AdminTab, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setAdminTab(k)}
                className={`px-3 py-1 rounded-lg font-label-sm text-label-sm whitespace-nowrap ${
                  adminTab === k
                    ? 'bg-primary text-on-primary font-bold'
                    : 'text-on-surface-variant bg-surface'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </header>

        <main className="w-full pt-space-md px-space-md bg-surface">
          <div className="flex flex-col w-full pb-space-xl">
            {/* Executive Overview Header Banner */}
            <section className="mb-space-lg">
              <div className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col xl:flex-row xl:items-center justify-between gap-space-md">
                <div className="flex flex-col space-y-1">
                  <div className="flex items-center gap-space-xs flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
                      LIVE BBMP FEED
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant font-mono">
                      STATION ID: BLR-BL-112-E
                    </span>
                  </div>
                  <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">
                    {address.city
                      ? address.city.toLowerCase() === 'bengaluru'
                        ? 'Bruhat Bengaluru Mahanagara Palike (BBMP)'
                        : `${address.city} Municipal Control Room`
                      : `${address.state || 'India'} Civic Control Room`}
                  </h1>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Control Room Operations •{' '}
                    {[address.area, address.city, address.state].filter(Boolean).join(', ') ||
                      (wardFilter === 'ward-112'
                        ? 'Ward 112 Indiranagar East'
                        : 'All Municipal Zones')}
                  </p>
                </div>

                {/* Quick Triage Strip */}
                <div className="flex items-center flex-wrap gap-2 sm:gap-3 bg-surface-container-low p-2 rounded-lg">
                  <div className="px-3 py-1.5 bg-surface-container-lowest rounded shadow-sm text-center">
                    <span className="font-label-sm text-label-sm text-on-surface-variant block uppercase tracking-wide">
                      Total Reports
                    </span>
                    <span className="font-headline-sm text-headline-sm text-on-surface font-bold">
                      {scopedReports.length}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 bg-error-container rounded text-center">
                    <span className="font-label-sm text-label-sm text-on-error-container block uppercase tracking-wide">
                      Critical
                    </span>
                    <span className="font-headline-sm text-headline-sm text-error font-bold">
                      {criticalCount}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 bg-surface-container-lowest rounded shadow-sm text-center">
                    <span className="font-label-sm text-label-sm text-on-surface-variant block uppercase tracking-wide">
                      Active
                    </span>
                    <span className="font-headline-sm text-headline-sm text-tertiary font-bold">
                      {activeCount}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 bg-secondary-container rounded text-center">
                    <span className="font-label-sm text-label-sm text-on-secondary-container block uppercase tracking-wide">
                      Resolved
                    </span>
                    <span className="font-headline-sm text-headline-sm text-secondary font-bold">
                      {resolvedCount}
                    </span>
                  </div>
                </div>
              </div>

              {/* Filter & Operational Toolbar */}
              <div className="mt-space-sm flex flex-wrap items-center justify-between gap-space-sm bg-surface-container-low px-space-md py-space-sm rounded-lg">
                <div className="flex flex-wrap items-center gap-space-sm">
                  <select
                    aria-label="Date window"
                    value={dateWindow}
                    onChange={(e) => {
                      setDateWindow(e.target.value as '7d' | '30d' | 'all')
                      onNotify('Updated reporting window.')
                    }}
                    className="bg-surface-container-lowest px-3 py-1.5 rounded-lg shadow-sm font-label-sm text-label-sm text-on-surface font-semibold"
                  >
                    <option value="all">All Time</option>
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                  </select>

                  <select
                    aria-label="Ward filter"
                    value={wardFilter}
                    onChange={(e) => {
                      setWardFilter(e.target.value as 'ward-112' | 'all')
                      onNotify('Switched ward scope.')
                    }}
                    className="bg-surface-container-lowest px-3 py-1.5 rounded-lg shadow-sm font-label-sm text-label-sm text-on-surface font-semibold"
                  >
                    <option value="all">All Municipal Zones</option>
                    <option value="ward-112">Ward 112 - Indiranagar East</option>
                  </select>

                  <select
                    aria-label="Operating state"
                    value={address.state}
                    onChange={(e) => {
                      const nextState = e.target.value
                      onAddressChange({
                        street: '',
                        area: '',
                        city: '',
                        state: nextState,
                        pincode: '',
                        coordinates: 'State Scope',
                      })
                      onNotify(`Admin jurisdiction set to ${nextState}.`)
                    }}
                    className="bg-surface-container-lowest px-3 py-1.5 rounded-lg shadow-sm font-label-sm text-label-sm text-on-surface font-semibold"
                  >
                    {!INDIAN_STATES_UTS.includes(address.state) && address.state && (
                      <option value={address.state}>{address.state}</option>
                    )}
                    {INDIAN_STATES_UTS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setManualSignal((s) => s + 1)
                      setLocationModalOpen(true)
                    }}
                    className="bg-surface-container-lowest hover:bg-surface-container px-3 py-1.5 rounded-lg shadow-sm font-label-sm text-label-sm text-primary font-semibold flex items-center gap-1 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]">edit_location_alt</span>
                    <span>Set Address Manually</span>
                  </button>

                  <div className="flex items-center gap-1 bg-surface-container-highest p-0.5 rounded-lg">
                    {(
                      [
                        ['all', `All (${scopedReports.length})`],
                        ['critical', `Critical (${criticalCount})`],
                        ['high', `High (${highCount})`],
                        ['medium', 'Medium / Low'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSeverityFilter(key)}
                        className={`px-2.5 py-1 font-label-sm text-label-sm rounded transition-colors ${
                          severityFilter === key
                            ? 'bg-surface-container-lowest text-error font-bold shadow-sm'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-space-xs">
                  <button
                    type="button"
                    onClick={() => onNotify('Control room feed synchronized.')}
                    className="flex items-center gap-1 px-3 py-1.5 bg-surface-container-lowest text-on-surface hover:bg-surface-variant rounded-lg font-label-sm text-label-sm transition-colors shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">sync</span>
                    <span>Refresh Feed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdvisoryModalOpen(true)}
                    className="flex items-center gap-1 px-3 py-1.5 bg-primary text-on-primary rounded-lg font-label-sm text-label-sm font-semibold hover:bg-primary-container transition-colors shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">add_alert</span>
                    <span>Broadcast Alert</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Metric KPI Cards */}
            {(adminTab === 'overview' || adminTab === 'analytics') && (
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-lg">
                <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-label-sm text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">
                      Scoped Reports
                    </span>
                    <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary-container">
                      <span className="material-symbols-outlined text-[18px]">record_voice_over</span>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-headline-xl text-headline-xl text-on-surface tracking-tight">
                      {scopedReports.length}
                    </span>
                    <span className="inline-flex items-center text-secondary font-label-sm text-label-sm font-bold">
                      Live Queue
                    </span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                    {dateWindow === '7d' ? 'Last 7 days' : dateWindow === '30d' ? 'Last 30 days' : 'All recorded filings'}
                  </p>
                </div>

                <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-label-sm text-label-sm font-semibold text-error uppercase tracking-wider flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-error"></span>
                      Priority Action
                    </span>
                    <div className="w-8 h-8 rounded-full bg-error-container flex items-center justify-center text-error">
                      <span className="material-symbols-outlined text-[18px]">warning</span>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-headline-xl text-headline-xl text-error tracking-tight">
                      {criticalCount}
                    </span>
                    <span className="font-label-md text-label-md text-on-surface-variant font-medium">
                      Critical Risks
                    </span>
                  </div>
                  <div className="mt-3 pt-2 flex items-center justify-between bg-error-container/40 p-2 rounded-lg">
                    <span className="font-label-sm text-label-sm text-error font-semibold">
                      SLA Target: &lt; 4 hrs
                    </span>
                    <span className="font-label-sm text-label-sm font-mono text-error font-bold">
                      {activeCount} open
                    </span>
                  </div>
                </div>

                <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-label-sm text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">
                      Dispatched Units
                    </span>
                    <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-primary">
                      <span className="material-symbols-outlined text-[18px]">engineering</span>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-headline-xl text-headline-xl text-on-surface tracking-tight">
                      {scopedReports.filter((r) => r.dispatched || r.status === 'in-progress').length}
                    </span>
                    <span className="font-label-md text-label-md text-on-surface-variant font-medium">
                      Active Tickets
                    </span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                    Field units assigned in queue
                  </p>
                </div>

                <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-label-sm text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">
                      Resolution Rate
                    </span>
                    <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-secondary">
                      <span className="material-symbols-outlined text-[18px]">
                        sentiment_very_satisfied
                      </span>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-headline-xl text-headline-xl text-primary tracking-tight">
                      {scopedReports.length
                        ? Math.round((resolvedCount / scopedReports.length) * 100)
                        : 0}
                      %
                    </span>
                    <span className="inline-flex items-center text-secondary font-label-sm text-label-sm font-bold">
                      {resolvedCount} closed
                    </span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                    Verified post-repair sign-offs
                  </p>
                </div>
              </section>
            )}

            {/* Live Map View */}
            {adminTab === 'live-map' && (
              <section className="mb-space-lg bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
                <div className="flex items-center justify-between mb-space-md">
                  <div>
                    <h2 className="font-headline-sm text-headline-sm text-on-surface">
                      Geo-Triage Hotspot Map
                    </h2>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      Select any incident pin to inspect photo evidence, transcript, or dispatch a crew
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminTab('overview')}
                    className="px-3 py-1.5 rounded-lg bg-surface-container text-primary font-label-sm text-label-sm font-semibold"
                  >
                    Back to Overview
                  </button>
                </div>
                <DynamicMapPreview
                  wide
                  coordinates={address.coordinates}
                  query={formatFullAddress(address) || address.state}
                  zoom={address.street || address.city ? 13 : 8}
                  className="w-full h-96 rounded-xl shadow-inner"
                >
                  <div className="relative z-10 w-full h-full bg-on-surface/10 p-4 flex flex-wrap items-center justify-around gap-4 overflow-y-auto">
                    {queueReports.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setInspectedReportId(r.id)}
                        className="px-3 py-2 rounded-xl bg-surface-container-lowest/95 shadow-lg flex items-center gap-2 hover:scale-105 transition-transform"
                      >
                        <span
                          className={`w-3 h-3 rounded-full ${
                            r.status === 'resolved'
                              ? 'bg-secondary'
                              : r.urgencyScore >= 88
                                ? 'bg-error animate-ping'
                                : 'bg-primary'
                          }`}
                        ></span>
                        <div className="text-left">
                          <div className="font-label-sm text-label-sm font-bold text-primary">
                            #{r.id} ({r.urgencyScore}/100)
                          </div>
                          <div className="font-label-sm text-label-sm text-on-surface truncate max-w-[180px]">
                            {r.location}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </DynamicMapPreview>
              </section>
            )}

            {/* Main Multi-Column Control Surface */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-lg">
              <div className="xl:col-span-8 flex flex-col space-y-space-lg min-w-0">
                {adminTab !== 'analytics' && (
                  <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
                    <div className="p-space-md bg-surface-container-lowest flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-headline-sm text-headline-sm text-on-surface">
                            Priority Triage Queue
                          </h2>
                          <span className="px-2 py-0.5 rounded-full bg-error text-on-error font-label-sm text-label-sm font-bold">
                            ADMIN
                          </span>
                        </div>
                        <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                          Live citizen submissions routed for municipal crew dispatch
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <span className="material-symbols-outlined absolute left-2.5 top-2 text-[18px] text-on-surface-variant">
                            search
                          </span>
                          <input
                            type="text"
                            aria-label="Search triage queue"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search ticket, road, ID..."
                            className="pl-8 pr-3 py-1.5 text-label-sm font-label-sm bg-surface-container-low rounded-lg focus:outline-none focus:ring-1 focus:ring-primary w-44 sm:w-52"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleExportCsv('ward-triage-queue.csv')}
                          className="p-1.5 bg-surface-container-low hover:bg-surface-variant rounded-lg text-on-surface-variant transition-colors"
                          title="Export CSV"
                          aria-label="Export queue CSV"
                        >
                          <span className="material-symbols-outlined text-[20px]">download</span>
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left table-auto">
                        <thead>
                          <tr className="bg-surface-container-low font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                            <th className="py-3 pl-3 pr-2">Ticket</th>
                            <th className="py-3 px-2">Location & Issue</th>
                            <th className="py-3 px-2 hidden 2xl:table-cell">Transcript</th>
                            <th className="py-3 px-2 text-center">Urgency</th>
                            <th className="py-3 pl-2 pr-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-surface-container">
                          {(adminTab === 'complaints-queue'
                            ? queueReports
                            : queueReports.slice(0, 6)
                          ).map((report, idx) => {
                            const isImmediate = report.urgencyScore >= 88
                            const isDispatching = dispatchingIds.includes(report.id)
                            const isPlaying = playingId === report.id
                            const isResolved = report.status === 'resolved'
                            return (
                              <tr
                                key={report.id}
                                className={`hover:bg-surface-container/50 transition-colors ${
                                  idx % 2 === 1 ? 'bg-surface-container-low/40' : ''
                                }`}
                              >
                                <td className="py-3 pl-3 pr-2 align-top whitespace-nowrap">
                                  <div className="flex flex-col">
                                    <span className="font-label-md text-label-md font-mono text-primary font-bold">
                                      #{report.id}
                                    </span>
                                    <span className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">
                                      {report.relativeTime}
                                    </span>
                                  </div>
                                </td>

                                <td className="py-3 px-2 align-top max-w-[230px]">
                                  <div className="flex flex-col">
                                    <div className="flex items-center gap-1 flex-wrap">
                                      <span
                                        className={`font-label-md text-label-md font-semibold line-clamp-2 ${
                                          isImmediate ? 'text-error' : 'text-on-surface'
                                        }`}
                                      >
                                        {report.title}
                                      </span>
                                      {isImmediate && (
                                        <span className="px-1.5 py-0.5 rounded bg-error text-on-error font-label-sm text-[10px] font-bold">
                                          CRITICAL
                                        </span>
                                      )}
                                    </div>
                                    <span className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-1 mt-0.5">
                                      <span className="material-symbols-outlined text-[14px] text-primary shrink-0">
                                        pin_drop
                                      </span>
                                      <span className="truncate">{report.location}</span>
                                    </span>
                                    <div className="2xl:hidden flex items-center gap-1.5 mt-1.5 text-on-surface-variant">
                                      <button
                                        type="button"
                                        onClick={() => handlePlayAudio(report)}
                                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 hover:opacity-90 ${
                                          isImmediate
                                            ? 'bg-error text-on-error'
                                            : 'bg-primary text-on-primary'
                                        }`}
                                        aria-label="Play audio snippet"
                                      >
                                        <span className="material-symbols-outlined text-[12px]">
                                          {isPlaying ? 'pause' : 'play_arrow'}
                                        </span>
                                      </button>
                                      <span className="font-body-sm text-[11px] italic truncate">
                                        &ldquo;{report.rawTranscript}&rdquo;
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3 px-2 align-top hidden 2xl:table-cell max-w-[220px]">
                                  <div className="p-2 rounded-lg bg-surface-container-low">
                                    <div className="flex items-center justify-between gap-1.5 mb-1">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <button
                                          type="button"
                                          onClick={() => handlePlayAudio(report)}
                                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 hover:opacity-90 ${
                                            isImmediate
                                              ? 'bg-error text-on-error'
                                              : 'bg-primary text-on-primary'
                                          }`}
                                          aria-label="Play audio snippet"
                                        >
                                          <span className="material-symbols-outlined text-[14px]">
                                            {isPlaying ? 'pause' : 'play_arrow'}
                                          </span>
                                        </button>
                                        <span className="font-label-sm text-label-sm font-mono text-on-surface-variant truncate">
                                          {report.languageLabel}
                                        </span>
                                      </div>
                                      <span className="font-label-sm text-label-sm font-semibold text-secondary shrink-0">
                                        {report.statusLabel}
                                      </span>
                                    </div>
                                    <p className="font-body-sm text-body-sm text-on-surface italic line-clamp-2">
                                      &ldquo;{report.rawTranscript}&rdquo;
                                    </p>
                                  </div>
                                </td>

                                <td className="py-3 px-2 align-top text-center whitespace-nowrap">
                                  <div className="inline-flex flex-col items-center">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full font-headline-sm text-headline-sm font-bold leading-tight ${
                                        isImmediate
                                          ? 'bg-error text-on-error'
                                          : report.urgencyScore >= 70
                                            ? 'bg-error-container text-error'
                                            : 'bg-tertiary-container/30 text-tertiary'
                                      }`}
                                    >
                                      {report.urgencyScore}
                                    </span>
                                    <span
                                      className={`font-label-sm text-label-sm font-semibold mt-0.5 ${
                                        report.urgencyScore >= 70 ? 'text-error' : 'text-tertiary'
                                      }`}
                                    >
                                      {report.urgencyLabel}
                                    </span>
                                  </div>
                                </td>

                                <td className="py-3 pl-2 pr-3 align-top text-right whitespace-nowrap">
                                  <div className="flex flex-col gap-1 items-end">
                                    {!isResolved && (
                                      <button
                                        type="button"
                                        onClick={() => handleDispatchClick(report)}
                                        disabled={report.dispatched || isDispatching}
                                        className={`px-2.5 py-1.5 rounded-lg font-label-sm text-label-sm font-semibold transition-colors shadow-sm flex items-center gap-1 ${
                                          report.dispatched
                                            ? 'bg-secondary text-on-secondary'
                                            : isImmediate
                                              ? 'bg-error text-on-error hover:opacity-90'
                                              : 'bg-primary text-on-primary hover:bg-primary-container'
                                        }`}
                                      >
                                        <span
                                          className={`material-symbols-outlined text-[15px] ${
                                            isDispatching ? 'animate-spin' : ''
                                          }`}
                                        >
                                          {report.dispatched
                                            ? 'check_circle'
                                            : isDispatching
                                              ? 'refresh'
                                              : 'send'}
                                        </span>
                                        <span>
                                          {report.dispatched
                                            ? 'Dispatched'
                                            : isDispatching
                                              ? 'Sending...'
                                              : 'Dispatch'}
                                        </span>
                                      </button>
                                    )}
                                    <div className="flex items-center gap-2">
                                      {!isResolved && (
                                        <button
                                          type="button"
                                          onClick={() => onResolveReport(report.id)}
                                          className="px-1.5 py-0.5 text-secondary hover:underline font-label-sm text-label-sm font-semibold"
                                        >
                                          Resolve
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setInspectedReportId(report.id)}
                                        className="px-1.5 py-0.5 text-on-surface-variant hover:text-primary font-label-sm text-label-sm font-semibold"
                                      >
                                        Inspect
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="p-space-sm bg-surface-container-low flex items-center justify-between font-label-sm text-label-sm text-on-surface-variant">
                      <span>Showing {queueReports.length} Queue Items</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAdminTab(adminTab === 'complaints-queue' ? 'overview' : 'complaints-queue')
                        }
                        className="text-primary font-bold hover:underline flex items-center gap-1"
                      >
                        <span>
                          {adminTab === 'complaints-queue'
                            ? 'Back to Overview'
                            : 'View All Triage Queue'}
                        </span>
                        <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Weekly Trend Visualization */}
                <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm mb-space-md">
                    <div>
                      <h2 className="font-headline-sm text-headline-sm text-on-surface">
                        Weekly Civic Influx: Voice vs Manual Text
                      </h2>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        Regional voice vs text report submissions across the week
                      </p>
                    </div>
                    <div className="flex items-center gap-space-md">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded bg-primary"></span>
                        <span className="font-label-sm text-label-sm text-on-surface-variant">
                          Voice Submissions
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded bg-secondary-fixed-dim"></span>
                        <span className="font-label-sm text-label-sm text-on-surface-variant">
                          Text Form
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="w-full h-56 pt-2">
                    <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 700 200">
                      <line stroke="#e0e3e5" strokeDasharray="3 3" x1="0" x2="700" y1="40" y2="40" />
                      <line stroke="#e0e3e5" strokeDasharray="3 3" x1="0" x2="700" y1="90" y2="90" />
                      <line stroke="#e0e3e5" strokeDasharray="3 3" x1="0" x2="700" y1="140" y2="140" />
                      <line stroke="#6e7977" strokeWidth="1" x1="0" x2="700" y1="180" y2="180" />
                      {[
                        { day: 'Mon', x: 50, vH: 110, tH: 40 },
                        { day: 'Tue', x: 145, vH: 125, tH: 35 },
                        { day: 'Wed', x: 240, vH: 135, tH: 45 },
                        { day: 'Thu', x: 335, vH: 120, tH: 38 },
                        { day: 'Fri', x: 430, vH: 150, tH: 50 },
                        { day: 'Sat', x: 525, vH: 100, tH: 30 },
                        { day: 'Sun', x: 620, vH: 70, tH: 20 },
                      ].map((bar) => (
                        <g key={bar.day}>
                          <rect fill="#005c55" height={bar.vH} rx="3" width="22" x={bar.x} y={180 - bar.vH} />
                          <rect
                            fill="#4fdbc8"
                            height={bar.tH}
                            rx="3"
                            width="22"
                            x={bar.x + 26}
                            y={180 - bar.tH}
                          />
                          <text
                            fill="#3e4947"
                            fontFamily="Inter"
                            fontSize="11"
                            textAnchor="middle"
                            x={bar.x + 24}
                            y="196"
                          >
                            {bar.day}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                </div>
              </div>

              {/* Right 4 Columns */}
              <div className="xl:col-span-4 flex flex-col space-y-space-lg min-w-0">
                <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm">
                  <div className="flex items-center justify-between mb-space-md">
                    <h2 className="font-headline-sm text-headline-sm text-on-surface">
                      Issue Categories
                    </h2>
                    <span className="font-label-sm text-label-sm text-on-surface-variant font-mono">
                      100% Live Split
                    </span>
                  </div>

                  <div className="space-y-space-md">
                    {categoryCounts.map((item, idx) => {
                      const colors = [
                        'bg-primary',
                        'bg-secondary',
                        'bg-tertiary',
                        'bg-outline',
                        'bg-primary-container',
                        'bg-secondary-fixed-dim',
                      ]
                      return (
                        <div key={item.cat}>
                          <div className="flex items-center justify-between font-label-md text-label-md mb-1">
                            <span className="text-on-surface flex items-center gap-1.5">
                              <span className={`w-2.5 h-2.5 rounded-full ${colors[idx % colors.length]}`}></span>
                              {item.cat}
                            </span>
                            <span className="font-bold text-on-surface">
                              {item.pct}%{' '}
                              <span className="font-normal text-on-surface-variant font-label-sm text-label-sm">
                                ({item.count})
                              </span>
                            </span>
                          </div>
                          <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                            <div
                              className={`${colors[idx % colors.length]} h-full rounded-full`}
                              style={{ width: `${item.pct}%` }}
                            ></div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Command Actions Panel */}
                <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm">
                  <h2 className="font-headline-sm text-headline-sm text-on-surface mb-space-sm">
                    Command Actions
                  </h2>
                  <div className="flex flex-col space-y-2">
                    <button
                      type="button"
                      onClick={() => setAdvisoryModalOpen(true)}
                      className="w-full flex items-center justify-between p-3 rounded-lg bg-surface-container-low hover:bg-surface-variant text-on-surface font-label-md text-label-md transition-colors text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-[20px] text-tertiary">
                          campaign
                        </span>
                        <div>
                          <span className="font-semibold block">Broadcast Ward Advisory</span>
                          <span className="font-label-sm text-label-sm text-on-surface-variant">
                            Publish live alert to Citizen Portal
                          </span>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                        chevron_right
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportCsv('cpgrams-ward-export.csv')}
                      className="w-full flex items-center justify-between p-3 rounded-lg bg-surface-container-low hover:bg-surface-variant text-on-surface font-label-md text-label-md transition-colors text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-[20px] text-primary">
                          description
                        </span>
                        <div>
                          <span className="font-semibold block">Export Official Report (CSV)</span>
                          <span className="font-label-sm text-label-sm text-on-surface-variant">
                            Download structured ward data
                          </span>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                        chevron_right
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAdminTab('live-map')}
                      className="w-full flex items-center justify-between p-3 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md transition-opacity hover:opacity-95 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-[20px]">map</span>
                        <div>
                          <span className="font-bold block">Switch to Geo-Triage Map</span>
                          <span className="font-label-sm text-label-sm text-on-primary-container">
                            Interactive hotspot cluster view
                          </span>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px]">launch</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Admin Inspect Report Modal */}
      {inspectedReport && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectedReportId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-inspect-title"
            className="bg-surface-container-lowest rounded-2xl max-w-xl w-full p-space-lg shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="font-label-sm text-label-sm font-bold text-primary">
                  #{inspectedReport.id} • {inspectedReport.statusLabel}
                </span>
                <h3 id="admin-inspect-title" className="font-headline-sm text-headline-sm text-on-surface">
                  {inspectedReport.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close report inspection"
                onClick={() => setInspectedReportId(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {(inspectedReport.photos?.[0] ?? inspectedReport.photoUrl) ? (
              <SafeImage
                src={inspectedReport.photos?.[0] ?? inspectedReport.photoUrl}
                alt={inspectedReport.title}
                className="w-full h-48 object-cover rounded-xl"
              />
            ) : (
              <div className="w-full h-28 rounded-xl bg-surface-container-low flex items-center justify-center text-on-surface-variant font-label-sm text-label-sm">
                No photo attached by citizen
              </div>
            )}

            <div className="p-3 rounded-xl bg-surface-container-low space-y-1">
              <div className="font-label-sm text-label-sm text-primary font-bold">
                Transcript ({inspectedReport.languageLabel})
              </div>
              <p className="font-body-sm text-body-sm text-on-surface italic">
                &ldquo;{inspectedReport.rawTranscript}&rdquo;
              </p>
              <div className="font-label-sm text-label-sm text-on-surface-variant pt-1">
                Location: <strong>{inspectedReport.location}</strong> ({inspectedReport.coordinates})
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              {inspectedReport.status !== 'resolved' && !inspectedReport.dispatched && (
                <button
                  type="button"
                  onClick={() => handleDispatchClick(inspectedReport)}
                  className="px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-bold"
                >
                  Dispatch Crew
                </button>
              )}
              {inspectedReport.status !== 'resolved' && (
                <button
                  type="button"
                  onClick={() => onResolveReport(inspectedReport.id)}
                  className="px-4 py-2 rounded-xl bg-secondary text-on-secondary font-label-md text-label-md font-bold"
                >
                  Mark Resolved
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Ward Advisory Modal */}
      {advisoryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAdvisoryModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="advisory-modal-title"
            className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-2xl space-y-4 animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="advisory-modal-title" className="font-headline-sm text-headline-sm text-on-surface">
                Broadcast Ward Advisory
              </h3>
              <button
                type="button"
                aria-label="Close advisory modal"
                onClick={() => setAdvisoryModalOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!advisoryMessage.trim()) return
                onPublishAdvisory(advisoryTitle.trim() || 'Ward Alert', advisoryMessage.trim())
                setAdvisoryMessage('')
                setAdvisoryModalOpen(false)
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="advisory-title-input" className="block font-label-sm text-label-sm font-semibold mb-1">
                  Advisory Title
                </label>
                <input
                  id="advisory-title-input"
                  type="text"
                  value={advisoryTitle}
                  onChange={(e) => setAdvisoryTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low ring-1 ring-outline-variant font-body-sm text-body-sm"
                  required
                />
              </div>
              <div>
                <label htmlFor="advisory-msg-input" className="block font-label-sm text-label-sm font-semibold mb-1">
                  Message to Citizens
                </label>
                <textarea
                  id="advisory-msg-input"
                  rows={3}
                  value={advisoryMessage}
                  onChange={(e) => setAdvisoryMessage(e.target.value)}
                  placeholder="e.g. Asphalt repair underway on CMH Road till 5:00 PM today."
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low ring-1 ring-outline-variant font-body-sm text-body-sm"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdvisoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-bold"
                >
                  Publish Advisory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Admin Jurisdiction & Manual Address Modal */}
      {locationModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLocationModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-location-modal-title"
            className="bg-surface-container-lowest rounded-2xl max-w-lg w-full p-space-md shadow-2xl space-y-3 animate-scaleUp max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3
                id="admin-location-modal-title"
                className="font-headline-sm text-headline-sm text-on-surface"
              >
                Change Admin State &amp; Address
              </h3>
              <button
                type="button"
                aria-label="Close address modal"
                onClick={() => setLocationModalOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <LocationAddressControl
              address={address}
              onAddressChange={(next) => {
                onAddressChange(next)
              }}
              onNotify={onNotify}
              forceOpenManualSignal={manualSignal}
            />
          </div>
        </div>
      )}
    </div>
  )
}
