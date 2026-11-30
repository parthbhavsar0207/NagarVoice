import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AVATAR_URL, LOGO_URL } from '../data/brandAssets.ts'
import type { CitizenUser } from '../data/authStore.ts'
import { INDIAN_STATE_LANGUAGES, getLanguageOption } from '../data/indianLanguages.ts'
import type { AppRoute, CivicReport, WardAdvisory } from '../data/reportsStore.ts'

export function SafeImage({
  src,
  alt,
  className,
  fallback,
}: {
  src: string
  alt: string
  className?: string
  fallback?: ReactNode
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  if (!src || failed) {
    return (
      <>
        {fallback ?? (
          <div
            className={`flex items-center justify-center bg-surface-container-high text-primary ${className ?? ''}`}
            aria-label={alt}
          >
            <span className="material-symbols-outlined text-[20px]">image</span>
          </div>
        )}
      </>
    )
  }
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />
}

const CITIZEN_NAV_ITEMS: { route: Exclude<AppRoute, 'overview'>; label: string; shortLabel: string; icon: string }[] = [
  { route: 'citizen-portal', label: 'Citizen Portal', shortLabel: 'Home', icon: 'home' },
  { route: 'voice-report', label: 'Voice Report', shortLabel: 'Report', icon: 'mic' },
  { route: 'track-reports', label: 'Track Reports', shortLabel: 'Track', icon: 'track_changes' },
]

export function LanguageSelector({
  languageId,
  onLanguageChange,
}: {
  languageId: string
  onLanguageChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const current = getLanguageOption(languageId)

  const filtered = INDIAN_STATE_LANGUAGES.filter((lang) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      lang.name.toLowerCase().includes(q) ||
      lang.nativeName.toLowerCase().includes(q) ||
      lang.states.toLowerCase().includes(q)
    )
  })

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Select Indian state language"
        className="flex items-center gap-1 bg-surface-container-low hover:bg-surface-container px-1.5 sm:px-2.5 py-1.5 rounded-lg text-primary font-label-sm text-label-sm font-bold transition-colors shadow-[0_1px_3px_rgba(0,0,0,0.04)] shrink-0"
      >
        <span className="material-symbols-outlined text-[15px] sm:text-[16px]">translate</span>
        <span className="max-w-[52px] sm:max-w-[110px] truncate">{current.nativeName}</span>
        <span className="material-symbols-outlined text-[14px] sm:text-[15px] text-on-surface-variant">expand_more</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-72 sm:w-96 bg-surface-container-lowest rounded-2xl shadow-2xl ring-1 ring-outline-variant/40 z-50 overflow-hidden">
            <div className="p-3 bg-surface-container-low border-b border-surface-container space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-on-surface font-bold">
                  Indian States & Languages ({INDIAN_STATE_LANGUAGES.length})
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close language selector"
                  className="text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-2.5 top-2 text-[17px] text-outline">
                  search
                </span>
                <input
                  type="text"
                  aria-label="Search state or language"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search state or language (e.g. Maharashtra, Tamil)..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-surface-container">
              {filtered.map((lang) => {
                const selected = lang.id === current.id
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => {
                      onLanguageChange(lang.id)
                      setOpen(false)
                      setSearch('')
                    }}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                      selected ? 'bg-secondary-container/40' : 'hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-label-md text-label-md font-bold text-on-surface">
                          {lang.nativeName}
                        </span>
                        <span className="font-label-sm text-label-sm text-primary font-semibold">
                          {lang.name}
                        </span>
                      </div>
                      <div className="font-label-sm text-label-sm text-on-surface-variant truncate">
                        {lang.states}
                      </div>
                    </div>
                    {selected && (
                      <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                        check_circle
                      </span>
                    )}
                  </button>
                )
              })}
              {filtered.length === 0 && (
                <div className="p-4 text-center font-body-sm text-body-sm text-on-surface-variant">
                  No state or language matched &ldquo;{search}&rdquo;.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export function CitizenHeader({
  activeRoute,
  onNavigate,
  languageId,
  onLanguageChange,
  locationLabel,
  reports,
  advisories,
  citizenUser,
  onOpenAuthModal,
  onOpenProfileModal,
  onSignOutCitizen,
  onSelectReport,
  onOpenLocationEdit,
}: {
  activeRoute: Exclude<AppRoute, 'overview'>
  onNavigate: (route: AppRoute) => void
  languageId: string
  onLanguageChange: (id: string) => void
  locationLabel: string
  reports: CivicReport[]
  advisories: WardAdvisory[]
  citizenUser: CitizenUser | null
  onOpenAuthModal: (mode: 'signin' | 'signup') => void
  onOpenProfileModal: () => void
  onSignOutCitizen: () => void
  onSelectReport: (id: string) => void
  onOpenLocationEdit: () => void
}) {
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [unreadCleared, setUnreadCleared] = useState(false)

  const latestAdvisory = advisories[0]
  const initials = citizenUser
    ? citizenUser.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'NV'

  return (
    <header className="sticky top-0 left-0 right-0 z-50 bg-surface/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      {latestAdvisory && (
        <div className="bg-secondary-container px-gutter sm:px-gutter-desktop py-1.5 text-center">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-1.5 text-on-secondary-container font-label-sm text-label-sm font-semibold">
            <span className="material-symbols-outlined text-[14px] shrink-0">campaign</span>
            <span className="line-clamp-2">
              {latestAdvisory.title}: {latestAdvisory.message}
            </span>
          </div>
        </div>
      )}

      <div className="h-16 max-w-7xl mx-auto px-3 sm:px-gutter-desktop flex items-center justify-between gap-1.5 sm:gap-space-sm">
        <div className="flex items-center gap-1.5 sm:gap-space-md min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('citizen-portal')}
            className="flex items-center gap-1.5 sm:gap-2 text-left focus:outline-none shrink-0"
          >
            <SafeImage
              src={LOGO_URL}
              alt="NagarVoice Logo"
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg object-contain shrink-0"
              fallback={
                <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px] sm:text-[20px]">graphic_eq</span>
                </span>
              }
            />
            <span className="font-headline-sm text-[15px] sm:text-headline-sm font-bold text-primary tracking-tight whitespace-nowrap">
              NagarVoice
            </span>
          </button>
          <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
            Citizen Voice Portal
          </span>
        </div>

        <nav
          aria-label="Citizen Navigation"
          className="hidden lg:flex items-center gap-space-xs bg-surface-container-low p-1 rounded-xl"
        >
          {CITIZEN_NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route
            return (
              <button
                key={item.route}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(item.route)}
                className={
                  isActive
                    ? 'px-space-md py-1.5 transition-colors bg-primary-container text-on-primary font-label-lg text-label-lg rounded-lg'
                    : 'px-space-md py-1.5 rounded-lg font-label-lg text-label-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors'
                }
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-space-sm shrink-0">
          <button
            type="button"
            onClick={onOpenLocationEdit}
            title="Update active address"
            className="hidden md:flex items-center gap-1 text-on-surface-variant hover:text-primary font-label-sm text-label-sm bg-surface-container px-2.5 py-1.5 rounded-full max-w-[180px] transition-colors"
          >
            <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
              location_on
            </span>
            <span className="truncate">{locationLabel}</span>
          </button>

          <LanguageSelector languageId={languageId} onLanguageChange={onLanguageChange} />

          <div className="relative">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                setNotifOpen((v) => !v)
                setProfileOpen(false)
              }}
              className="relative p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container transition-colors"
            >
              <span className="material-symbols-outlined">notifications</span>
              {!unreadCleared && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-error"></span>
              )}
            </button>

            {notifOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-surface-container-lowest rounded-2xl shadow-2xl ring-1 ring-outline-variant/40 z-50 overflow-hidden">
                  <div className="p-3 bg-surface-container-low flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Civic Status Updates
                    </span>
                    <button
                      type="button"
                      onClick={() => setUnreadCleared(true)}
                      className="font-label-sm text-label-sm text-primary font-semibold hover:underline"
                    >
                      Mark read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-surface-container">
                    {advisories.map((adv) => (
                      <div key={adv.id} className="p-3 bg-secondary-container/20">
                        <div className="font-label-sm text-label-sm font-bold text-primary">
                          {adv.title}
                        </div>
                        <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                          {adv.message}
                        </p>
                      </div>
                    ))}
                    {reports.slice(0, 4).map((rep) => (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false)
                          onSelectReport(rep.id)
                        }}
                        className="w-full p-3 text-left hover:bg-surface-container-low transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-label-sm text-label-sm font-bold text-primary">
                            #{rep.id} • {rep.statusLabel}
                          </span>
                          <span className="font-label-sm text-label-sm text-outline">
                            {rep.relativeTime}
                          </span>
                        </div>
                        <p className="font-body-sm text-body-sm text-on-surface truncate mt-0.5">
                          {rep.title}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {citizenUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v)
                  setNotifOpen(false)
                }}
                aria-label="Account menu"
                className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-surface-container-low hover:bg-surface-container transition-colors"
              >
                <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center font-label-sm font-bold">
                  {initials}
                </span>
                <span className="hidden sm:inline font-label-sm text-label-sm font-semibold text-on-surface max-w-[100px] truncate">
                  {citizenUser.fullName.split(' ')[0]}
                </span>
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-64 bg-surface-container-lowest rounded-2xl shadow-2xl ring-1 ring-outline-variant/40 z-50 p-3 space-y-2">
                    <div className="pb-2 border-b border-surface-container flex items-center gap-2.5">
                      <SafeImage
                        src={AVATAR_URL}
                        alt={citizenUser.fullName}
                        className="w-9 h-9 rounded-full object-cover ring-1 ring-outline-variant"
                        fallback={
                          <span className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-label-sm font-bold">
                            {initials}
                          </span>
                        }
                      />
                      <div className="min-w-0">
                        <div className="font-label-md text-label-md font-bold text-on-surface truncate">
                          {citizenUser.fullName}
                        </div>
                        <div className="font-label-sm text-label-sm text-on-surface-variant truncate">
                          {citizenUser.contact}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        onOpenProfileModal()
                      }}
                      className="w-full px-3 py-2 rounded-lg text-left font-label-md text-label-md text-primary font-semibold hover:bg-secondary-container/30 flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        manage_accounts
                      </span>
                      Edit Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        onNavigate('track-reports')
                      }}
                      className="w-full px-3 py-2 rounded-lg text-left font-label-md text-label-md text-on-surface hover:bg-surface-container-low flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[18px] text-primary">
                        assignment
                      </span>
                      My Tracked Reports
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        onSignOutCitizen()
                      }}
                      className="w-full px-3 py-2 rounded-lg text-left font-label-md text-label-md text-error font-semibold hover:bg-error-container/30 flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[18px]">logout</span>
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAuthModal('signin')}
                className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary sm:bg-surface-container-low sm:text-primary hover:opacity-90 font-label-sm text-label-sm font-bold transition-colors whitespace-nowrap"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuthModal('signup')}
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container font-label-sm text-label-sm font-bold transition-colors whitespace-nowrap"
              >
                Sign Up
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="lg:hidden border-t border-surface-container bg-surface-container-low/80 px-gutter py-1.5 flex items-center justify-around gap-1 overflow-x-auto">
        {CITIZEN_NAV_ITEMS.map((item) => {
          const isActive = activeRoute === item.route
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-label-sm text-label-sm whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-primary-container text-on-primary font-semibold'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{item.icon}</span>
              <span>{item.shortLabel}</span>
            </button>
          )
        })}
      </div>
    </header>
  )
}

export function PrototypeFooter() {
  const [infoModal, setInfoModal] = useState<'privacy' | 'accessibility' | 'api' | null>(null)

  useEffect(() => {
    if (!infoModal) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoModal(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [infoModal])

  return (
    <>
      <footer className="w-full bg-surface-container-low mt-space-xl">
        <div className="max-w-7xl mx-auto px-gutter-desktop py-space-lg flex flex-col md:flex-row items-center justify-between gap-space-md text-on-surface-variant font-label-sm text-label-sm">
          <div>
            <span>© 2026 NagarVoice (Suno) Civic Reporting Platform.</span>
          </div>
          <div className="flex flex-wrap items-center gap-space-md">
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="hover:text-primary transition-colors"
            >
              Privacy & Data Ethics
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('accessibility')}
              className="hover:text-primary transition-colors"
            >
              Acoustic Accessibility
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('api')}
              className="hover:text-primary transition-colors"
            >
              Municipal Integration
            </button>
          </div>
        </div>
      </footer>

      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-info-title"
            className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="footer-info-title" className="font-headline-sm text-headline-sm text-on-surface">
                {infoModal === 'privacy'
                  ? 'Privacy & Data Ethics'
                  : infoModal === 'accessibility'
                    ? 'Acoustic Accessibility'
                    : 'Municipal Integration'}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setInfoModal(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              {infoModal === 'privacy'
                ? 'Voice transcripts, camera captures, and location addresses are stored locally in your browser (localStorage) for civic report submission and tracking without invasive third-party ad tracking.'
                : infoModal === 'accessibility'
                  ? 'NagarVoice supports multilingual speech recognition across all Indian states and union territories alongside keyboard input, high-contrast typography, and screen-reader status announcements.'
                  : 'Filed civic grievances are formatted for municipal ward triage workflows (BBMP / PWD / BESCOM / BWSSB) with geospatial coordinates, photographic evidence, and urgency scoring.'}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
