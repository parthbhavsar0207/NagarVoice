import { createDemoTicket, formatTicketTime, loadDemoTickets } from '../demoTickets.ts'
import { POTHOLE_DETAIL_URL, POTHOLE_EVIDENCE_URL } from './brandAssets.ts'

export type AppRoute = 'citizen-portal' | 'voice-report' | 'track-reports' | 'overview'

export type ReportStatus =
  | 'draft'
  | 'submitted'
  | 'acknowledged'
  | 'in-progress'
  | 'resolved'
  | 'rejected'

export type TimelineStep = {
  title: string
  timestamp: string
  description: string
  state: 'done' | 'active' | 'pending'
}

export type CivicReport = {
  id: string
  title: string
  category: string
  status: ReportStatus
  statusLabel: string
  location: string
  ward: string
  coordinates: string
  rawTranscript: string
  englishTranslation: string
  languageLabel: string
  confidence: string
  urgencyScore: number
  urgencyLabel: 'Low Risk' | 'Medium' | 'High Risk' | 'Immediate'
  aiAssessment: string
  dispatchUpdate: string
  eta: string
  createdAt: string
  relativeTime: string
  source: string
  audioDuration: string
  photoUrl: string
  photos?: string[]
  photoId: string
  duplicateNote?: string
  dispatched?: boolean
  isUserCreated?: boolean
  timeline: TimelineStep[]
}

export type WardAdvisory = {
  id: string
  title: string
  message: string
  createdAt: string
}

export const CUSTOM_REPORTS_KEY = 'suno.nagarvoice.reports.v2'
export const ADVISORIES_KEY = 'suno.nagarvoice.advisories.v1'

const VALID_STATUSES: ReportStatus[] = [
  'draft',
  'submitted',
  'acknowledged',
  'in-progress',
  'resolved',
  'rejected',
]

export const SEEDED_REPORTS: CivicReport[] = [
  {
    id: 'NV-8821',
    title: 'Hazardous Pothole near Metro Pillar 42',
    category: 'Pothole',
    status: 'in-progress',
    statusLabel: 'In Progress',
    location: 'CMH Road, Indiranagar',
    ward: 'Ward 112 • BBMP East Zone',
    coordinates: '12.9784° N, 77.6408° E',
    rawTranscript:
      'CMH road metro pillar 42 ke theek samne bahut bada gaddha hai, rebar dikh rahi hai. Raat ko bike slip ho sakti hai, kripya jaldi patch kijiye.',
    englishTranslation:
      'A very large pothole has formed directly opposite metro pillar 42 on CMH Road with exposed reinforcing bars. Motorbikes risk skidding at night; urgent patching requested.',
    languageLabel: 'Hinglish → English',
    confidence: '98.4%',
    urgencyScore: 92,
    urgencyLabel: 'Immediate',
    aiAssessment:
      'Critical road surface crater (approx. 40cm depth, 1.2m diameter) directly in two-wheeler vehicular track on busy metro arterial corridor. Severe collision hazard.',
    dispatchUpdate: 'Municipal Road Engineering Unit #4 en route with cold-mix asphalt patcher.',
    eta: 'Today, 6:00 PM',
    createdAt: '2026-11-29T10:14:00+05:30',
    relativeTime: 'Yesterday',
    source: 'Voice Call (0:42s)',
    audioDuration: '00:16',
    photoUrl: POTHOLE_DETAIL_URL,
    photos: [POTHOLE_DETAIL_URL],
    photoId: '#EVD-8821-A',
    duplicateNote: 'Potential Duplicate of #NV-8819 (96% geo-match)',
    timeline: [
      {
        title: 'Report Initiated via Voice AI',
        timestamp: 'Yesterday, 10:14 AM',
        description:
          'Citizen voice memo uploaded from Indiranagar; municipal audio ingestion parser converted audio to structured report.',
        state: 'done',
      },
      {
        title: 'AI Categorization & Urgency Assigned (92/100)',
        timestamp: 'Yesterday, 10:15 AM',
        description:
          'Categorized as Pothole / Road Hazard. Prioritized above standard queue due to metro arterial proximity.',
        state: 'done',
      },
      {
        title: 'Grievance Acknowledged by Ward 112 Control Room',
        timestamp: 'Yesterday, 11:30 AM',
        description:
          'Verified by Desk Officer Ramesh K.; physical inspection flag triggered in municipal portal.',
        state: 'done',
      },
      {
        title: 'Work Order #WO-492 Issued to Assistant Engineer',
        timestamp: 'Today, 08:00 AM',
        description:
          'Road Maintenance Contractor assigned. Asphalt rapid patch mix dispatched via Vehicle KA-03-G-9102.',
        state: 'active',
      },
      {
        title: 'Expected Physical Rectification & Closing Sign-off',
        timestamp: 'Target: Today by 6:00 PM',
        description:
          'Upon completion, on-site engineer will upload a timestamped post-repair photograph for closure.',
        state: 'pending',
      },
    ],
  },
  {
    id: 'NV-8830',
    title: 'BWSSB Pipeline Cave-in',
    category: 'Drainage & Safety',
    status: 'submitted',
    statusLabel: 'Critical',
    location: '12th Main Road, HAL 2nd Stage',
    ward: 'Ward 112 • BBMP East Zone',
    coordinates: '12.9718° N, 77.6412° E',
    rawTranscript:
      'Road collapsed completely near the bakery, clean water gushing out onto 12th Main Road.',
    englishTranslation:
      'Water supply line rupture and road surface depression near the bakery on 12th Main Road, causing continuous water discharge and sinkhole risk.',
    languageLabel: 'Hinglish / English',
    confidence: '99.0%',
    urgencyScore: 95,
    urgencyLabel: 'Immediate',
    aiAssessment:
      'Active subsurface water main breach causing progressive asphalt undermining. Immediate barricading and BWSSB valve isolation required.',
    dispatchUpdate: 'Emergency alert queued for BWSSB & BBMP joint rapid response team.',
    eta: 'Within 2 Hours',
    createdAt: '2026-11-29T19:52:00+05:30',
    relativeTime: '8 mins ago',
    source: 'Voice Call (1:12s)',
    audioDuration: '01:12',
    photoUrl: POTHOLE_EVIDENCE_URL,
    photos: [POTHOLE_EVIDENCE_URL],
    photoId: '#EVD-8830-A',
    timeline: [
      {
        title: 'Emergency Voice Call Ingested',
        timestamp: 'Today, 09:52 AM',
        description: 'Acoustic emergency keywords detected ("collapsed", "water gushing").',
        state: 'done',
      },
      {
        title: 'Urgency Score 95/100 Escalation',
        timestamp: 'Today, 09:53 AM',
        description: 'Auto-routed to Critical Queue with < 4h SLA target.',
        state: 'active',
      },
      {
        title: 'BWSSB Joint Crew Dispatch',
        timestamp: 'Pending confirmation',
        description: 'Awaiting field crew acknowledgment and valve shutoff.',
        state: 'pending',
      },
    ],
  },
  {
    id: 'NV-8805',
    title: 'Traffic Signal Cable Exposed',
    category: 'Streetlights & Electrics',
    status: 'in-progress',
    statusLabel: 'High Risk',
    location: 'Double Road, Old Airport Exit',
    ward: 'Ward 112 • BBMP East Zone',
    coordinates: '12.9612° N, 77.6456° E',
    rawTranscript: 'Signal light ka wire footpath pe gira hua hai, sparks visible in rain.',
    englishTranslation:
      'BESCOM power conduit snapped across sidewalk near traffic signal; live electrical sparks observed during rainfall.',
    languageLabel: 'Hinglish → English',
    confidence: '96.0%',
    urgencyScore: 84,
    urgencyLabel: 'High Risk',
    aiAssessment:
      'Live low-tension pedestrian hazard on wet pavement near signal junction. BESCOM electrical crew isolation prioritized.',
    dispatchUpdate: 'BESCOM East Sub-Division Electrical Van alerted.',
    eta: 'Today, 2:30 PM',
    createdAt: '2026-11-29T19:38:00+05:30',
    relativeTime: '22 mins ago',
    source: 'WhatsApp Audio (0:29s)',
    audioDuration: '00:29',
    photoUrl: POTHOLE_DETAIL_URL,
    photos: [POTHOLE_DETAIL_URL],
    photoId: '#EVD-8805-A',
    timeline: [
      {
        title: 'WhatsApp Audio Note Received',
        timestamp: 'Today, 09:38 AM',
        description: 'Citizen submitted audio via NagarVoice WhatsApp gateway.',
        state: 'done',
      },
      {
        title: 'BESCOM Safety Ticket Triggered',
        timestamp: 'Today, 09:42 AM',
        description: 'Electrical hazard routed to feeder response unit.',
        state: 'active',
      },
    ],
  },
  {
    id: 'NV-8714',
    title: 'Open Manhole without Warning Barricade',
    category: 'Drainage & Safety',
    status: 'acknowledged',
    statusLabel: 'Acknowledged',
    location: '100 Feet Rd, Junction',
    ward: 'Ward 112 • BBMP East Zone',
    coordinates: '12.9756° N, 77.6409° E',
    rawTranscript:
      'Broken cement slab on manhole cover, sharp rusted bars sticking out on footpath near 100 Feet Rd junction.',
    englishTranslation:
      'Storm drain lid displaced during midnight municipal cleaning; open drop and exposed rebar hazardous near pedestrian crossing.',
    languageLabel: 'English',
    confidence: '97.5%',
    urgencyScore: 86,
    urgencyLabel: 'High Risk',
    aiAssessment:
      'Uncovered pedestrian drain cavity with protruding rebar on high-footfall retail corridor.',
    dispatchUpdate: 'Temporary cones installed; BWSSB notified for slab replacement.',
    eta: 'Tomorrow, 11:00 AM',
    createdAt: '2026-11-27T14:20:00+05:30',
    relativeTime: '2 days ago',
    source: 'Voice Report (0:34s)',
    audioDuration: '00:34',
    photoUrl: POTHOLE_EVIDENCE_URL,
    photos: [POTHOLE_EVIDENCE_URL],
    photoId: '#EVD-8714-A',
    timeline: [
      {
        title: 'Voice Report Submitted',
        timestamp: '2 days ago, 2:20 PM',
        description: 'Logged via NagarVoice Citizen Portal.',
        state: 'done',
      },
      {
        title: 'Temporary Safety Barricading Completed',
        timestamp: '2 days ago, 4:10 PM',
        description: 'Reflective cones placed around manhole opening.',
        state: 'active',
      },
      {
        title: 'Precast Concrete Slab Replacement',
        timestamp: 'Scheduled',
        description: 'BWSSB masonry unit assigned for replacement.',
        state: 'pending',
      },
    ],
  },
  {
    id: 'NV-8602',
    title: 'Severe Waterlogging & Broken Footpath',
    category: 'Waterlogging',
    status: 'resolved',
    statusLabel: 'Resolved',
    location: '12th Main Indiranagar',
    ward: 'Ward 112 • BBMP East Zone',
    coordinates: '12.9711° N, 77.6389° E',
    rawTranscript:
      'Library ke samne do light band hain aur poora footpath pe paani bhara hua hai.',
    englishTranslation:
      'Knee-high standing monsoon water on walkway due to clogged run-off grate and adjacent streetlight outage.',
    languageLabel: 'Hindi → English',
    confidence: '95.8%',
    urgencyScore: 74,
    urgencyLabel: 'High Risk',
    aiAssessment: 'Silt-blocked stormwater grate causing pedestrian carriageway spillover.',
    dispatchUpdate: 'Rectified by Rapid Drain Squad & BBMP Electrical Crew.',
    eta: 'Completed',
    createdAt: '2026-11-25T09:15:00+05:30',
    relativeTime: '4 days ago',
    source: 'Voice Report (0:25s)',
    audioDuration: '00:25',
    photoUrl: POTHOLE_DETAIL_URL,
    photos: [POTHOLE_DETAIL_URL],
    photoId: '#EVD-8602-A',
    timeline: [
      {
        title: 'Report Submitted',
        timestamp: '4 days ago',
        description: 'Citizen voice clip processed in Hindi.',
        state: 'done',
      },
      {
        title: 'Drain Desilting & Luminaire Replacement',
        timestamp: '3 days ago',
        description: 'Rapid Drain Squad cleared inlet and restored streetlamp.',
        state: 'done',
      },
      {
        title: 'Verified by Citizen Check',
        timestamp: '3 days ago',
        description: 'Closure confirmed via follow-up.',
        state: 'done',
      },
    ],
  },
  {
    id: 'NV-8511',
    title: 'Fallen Tree Branch obstructing bus lane',
    category: 'Obstruction',
    status: 'resolved',
    statusLabel: 'Resolved',
    location: 'Old Airport Rd',
    ward: 'Ward 112 • BBMP East Zone',
    coordinates: '12.9598° N, 77.6481° E',
    rawTranscript: 'Gulmohar tree limb severed after heavy storm, blocking BMTC bus transit corridor.',
    englishTranslation:
      'Fallen tree branch obstructing left bus lane along Old Airport Road near Domlur flyover approach.',
    languageLabel: 'English',
    confidence: '98.1%',
    urgencyScore: 81,
    urgencyLabel: 'High Risk',
    aiAssessment: 'Arterial transit bottleneck cleared by BBMP Forest Cell.',
    dispatchUpdate: 'Cleared in 3 hours by BBMP Tree Emergency Squad.',
    eta: 'Completed',
    createdAt: '2026-11-20T07:45:00+05:30',
    relativeTime: '1 week ago',
    source: 'Voice Call (0:19s)',
    audioDuration: '00:19',
    photoUrl: POTHOLE_EVIDENCE_URL,
    photos: [POTHOLE_EVIDENCE_URL],
    photoId: '#EVD-8511-A',
    timeline: [
      {
        title: 'Voice Report Logged',
        timestamp: '1 week ago',
        description: 'Location locked on Old Airport Rd.',
        state: 'done',
      },
      {
        title: 'Tree Emergency Squad Cleared Lane',
        timestamp: '1 week ago (+3h)',
        description: 'Traffic corridor restored and verified.',
        state: 'done',
      },
    ],
  },
  {
    id: 'NV-8430',
    title: 'Faded Pedestrian Zebra Crossing near School',
    category: 'Traffic Safety',
    status: 'draft',
    statusLabel: 'Draft',
    location: '80 Feet Rd, Indiranagar',
    ward: 'Ward 112 • BBMP East Zone',
    coordinates: '12.9742° N, 77.6445° E',
    rawTranscript: 'School ke samne zebra crossing bilkul mit gayi hai, subah bachon ko problem hoti hai.',
    englishTranslation:
      'Voice input recognized high-risk school zone paint erosion on 80 Feet Road. Pending photo confirmation.',
    languageLabel: 'Hinglish → English',
    confidence: '94.5%',
    urgencyScore: 68,
    urgencyLabel: 'Medium',
    aiAssessment: 'School crossing visibility degradation; scheduled for thermoplastic repainting.',
    dispatchUpdate: 'Saved draft — ready for final confirmation.',
    eta: 'Pending submission',
    createdAt: '2026-11-12T08:00:00+05:30',
    relativeTime: '18 days ago',
    source: 'Voice Draft (0:18s)',
    audioDuration: '00:18',
    photoUrl: POTHOLE_DETAIL_URL,
    photos: [POTHOLE_DETAIL_URL],
    photoId: '#EVD-8430-DRAFT',
    timeline: [
      {
        title: 'Voice Note Saved as Draft',
        timestamp: '18 days ago, 08:00 AM',
        description: 'Ready for final review and submission.',
        state: 'active',
      },
    ],
  },
]

function sanitizeStoredReport(raw: unknown): CivicReport | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<CivicReport>
  if (typeof r.id !== 'string' || !r.id.trim()) return null
  const status: ReportStatus = VALID_STATUSES.includes(r.status as ReportStatus)
    ? (r.status as ReportStatus)
    : 'submitted'
  const score =
    typeof r.urgencyScore === 'number' && Number.isFinite(r.urgencyScore)
      ? Math.max(0, Math.min(100, Math.round(r.urgencyScore)))
      : 50
  const photos = Array.isArray(r.photos)
    ? r.photos.filter((p): p is string => typeof p === 'string' && p.length > 0)
    : []
  const timeline = Array.isArray(r.timeline)
    ? r.timeline.filter(
        (t): t is TimelineStep =>
          Boolean(t) &&
          typeof t === 'object' &&
          typeof t.title === 'string' &&
          typeof t.timestamp === 'string' &&
          typeof t.description === 'string',
      )
    : []

  return {
    id: r.id,
    title: typeof r.title === 'string' && r.title ? r.title : 'Civic Report',
    category: typeof r.category === 'string' && r.category ? r.category : 'Pothole',
    status,
    statusLabel: typeof r.statusLabel === 'string' && r.statusLabel ? r.statusLabel : 'Submitted',
    location: typeof r.location === 'string' ? r.location : 'Location unspecified',
    ward: typeof r.ward === 'string' ? r.ward : 'Municipal Zone',
    coordinates: typeof r.coordinates === 'string' ? r.coordinates : 'Manual Address',
    rawTranscript: typeof r.rawTranscript === 'string' ? r.rawTranscript : '',
    englishTranslation: typeof r.englishTranslation === 'string' ? r.englishTranslation : '',
    languageLabel: typeof r.languageLabel === 'string' ? r.languageLabel : 'Citizen Entry',
    confidence: typeof r.confidence === 'string' ? r.confidence : '98%',
    urgencyScore: score,
    urgencyLabel:
      score >= 88
        ? 'Immediate'
        : score >= 70
          ? 'High Risk'
          : score >= 40
            ? 'Medium'
            : 'Low Risk',
    aiAssessment: typeof r.aiAssessment === 'string' ? r.aiAssessment : '',
    dispatchUpdate: typeof r.dispatchUpdate === 'string' ? r.dispatchUpdate : '',
    eta: typeof r.eta === 'string' ? r.eta : 'Within 24h',
    createdAt:
      typeof r.createdAt === 'string' && Number.isFinite(Date.parse(r.createdAt))
        ? r.createdAt
        : new Date().toISOString(),
    relativeTime: typeof r.relativeTime === 'string' ? r.relativeTime : 'Recently',
    source: typeof r.source === 'string' ? r.source : 'NagarVoice Web',
    audioDuration: typeof r.audioDuration === 'string' ? r.audioDuration : '00:12',
    photoUrl: typeof r.photoUrl === 'string' ? r.photoUrl : (photos[0] ?? ''),
    photos,
    photoId: typeof r.photoId === 'string' ? r.photoId : `#EVD-${r.id.slice(-4)}`,
    duplicateNote: typeof r.duplicateNote === 'string' ? r.duplicateNote : undefined,
    dispatched: Boolean(r.dispatched),
    isUserCreated: Boolean(r.isUserCreated),
    timeline,
  }
}

export function loadAllReports(): CivicReport[] {
  const storedMap = new Map<string, CivicReport>()
  const userCreated: CivicReport[] = []

  try {
    const raw = window.localStorage.getItem(CUSTOM_REPORTS_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const valid = sanitizeStoredReport(item)
          if (!valid) continue
          storedMap.set(valid.id, valid)
          if (valid.isUserCreated || !SEEDED_REPORTS.some((s) => s.id === valid.id)) {
            userCreated.push(valid)
          }
        }
      }
    }
  } catch {
    // Ignore storage errors
  }

  for (const ticket of loadDemoTickets()) {
    if (!storedMap.has(ticket.reference)) {
      const fallback: CivicReport = {
        id: ticket.reference,
        title: ticket.issue.length > 64 ? `${ticket.issue.slice(0, 61)}...` : ticket.issue,
        category: detectCategoryFromText(ticket.issue),
        status: 'submitted',
        statusLabel: 'Submitted',
        location: ticket.location,
        ward: 'Municipal Zone',
        coordinates: 'Manual Address',
        rawTranscript: ticket.issue,
        englishTranslation: ticket.issue,
        languageLabel: 'Citizen Entry',
        confidence: '100%',
        urgencyScore: assessCivicUrgency(detectCategoryFromText(ticket.issue), ticket.issue).score,
        urgencyLabel: assessCivicUrgency(detectCategoryFromText(ticket.issue), ticket.issue).label as CivicReport['urgencyLabel'],
        aiAssessment: 'Citizen-filed civic report saved and queued for ward triage.',
        dispatchUpdate: 'Submitted to Triage Queue.',
        eta: 'Within 24h',
        createdAt: ticket.createdAt,
        relativeTime: formatTicketTime(ticket.createdAt),
        source: 'Suno Web Voice/Text',
        audioDuration: '00:12',
        photoUrl: '',
        photos: [],
        photoId: `#EVD-${ticket.reference.slice(-4)}`,
        isUserCreated: true,
        timeline: [
          {
            title: 'Report Confirmed',
            timestamp: formatTicketTime(ticket.createdAt),
            description: 'Citizen description and location verified.',
            state: 'done',
          },
        ],
      }
      storedMap.set(fallback.id, fallback)
      userCreated.push(fallback)
    }
  }

  // Keep user-created newest-first, then seeded reports in-place (with any edits preserved in place)
  userCreated.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  const mergedSeeded = SEEDED_REPORTS.map((s) => storedMap.get(s.id) ?? s)
  return [...userCreated, ...mergedSeeded]
}

export function saveCustomReports(reports: CivicReport[]): boolean {
  try {
    const modifiedOrCustom = reports.filter((r) => {
      if (r.isUserCreated) return true
      const original = SEEDED_REPORTS.find((s) => s.id === r.id)
      if (!original) return true
      return JSON.stringify(original) !== JSON.stringify(r)
    })
    window.localStorage.setItem(CUSTOM_REPORTS_KEY, JSON.stringify(modifiedOrCustom))
    return true
  } catch {
    return false
  }
}

export function loadWardAdvisories(): WardAdvisory[] {
  try {
    const raw = window.localStorage.getItem(ADVISORIES_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (a): a is WardAdvisory =>
            Boolean(a) &&
            typeof a === 'object' &&
            typeof (a as WardAdvisory).id === 'string' &&
            typeof (a as WardAdvisory).title === 'string' &&
            typeof (a as WardAdvisory).message === 'string',
        )
      }
    }
  } catch {
    // Ignore
  }
  return []
}

export function saveWardAdvisories(advisories: WardAdvisory[]): boolean {
  try {
    window.localStorage.setItem(ADVISORIES_KEY, JSON.stringify(advisories))
    return true
  } catch {
    return false
  }
}

export type UrgencyAssessment = {
  score: number
  label: 'Pending' | 'Low Risk' | 'Medium' | 'High Risk' | 'Immediate'
  sla: string
  factors: string[]
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function matchesAnyTerm(combined: string, terms: string[]): boolean {
  return terms.some((term) => {
    if (/^[\x20-\x7E]+$/.test(term)) {
      return new RegExp(`\\b${escapeRegex(term)}\\b`, 'i').test(combined)
    }
    return combined.includes(term)
  })
}

export function detectCategoryFromText(text: string): string {
  const lower = text.toLowerCase()
  if (matchesAnyTerm(lower, ['pothole', 'potholes', 'crater', 'gaddha', 'खड्डा', 'गड्ढा', 'गुंडी', 'குழி']))
    return 'Pothole'
  if (matchesAnyTerm(lower, ['manhole', 'drain', 'sewer', 'gutter', 'pipeline', 'pipe', 'mainhole', 'नाला', 'ड्रेनेज']))
    return 'Drainage & Safety'
  if (matchesAnyTerm(lower, ['streetlight', 'light', 'wire', 'cable', 'spark', 'sparking', 'electric', 'bescom', 'bijli', 'taar', 'बिजली']))
    return 'Streetlights & Electrics'
  if (matchesAnyTerm(lower, ['waterlog', 'flood', 'flooded', 'stagnant', 'jalbharav', 'पाणी साचले', 'जलभराव']))
    return 'Waterlogging'
  if (matchesAnyTerm(lower, ['tree', 'branch', 'fallen', 'debris', 'garbage', 'blocked', 'पेड़']))
    return 'Obstruction'
  if (matchesAnyTerm(lower, ['zebra', 'crossing', 'signal', 'signboard', 'speed breaker', 'traffic']))
    return 'Traffic Safety'
  return 'Pothole'
}

export function assessCivicUrgency(
  category: string,
  text: string,
  clarification = '',
  photoCount = 0,
): UrgencyAssessment {
  const combined = `${text} ${clarification}`.trim().toLowerCase()
  if (text.trim().length < 3) {
    return {
      score: 0,
      label: 'Pending',
      sla: '—',
      factors: ['Enter or speak a description to calculate risk'],
    }
  }

  const categoryBase: Record<string, number> = {
    'Traffic Safety': 32,
    Obstruction: 38,
    Waterlogging: 40,
    Pothole: 38,
    'Drainage & Safety': 46,
    'Streetlights & Electrics': 44,
  }

  let score = categoryBase[category] ?? 38
  const factors: string[] = [`Base (${category}): ${score}`]

  // Critical life-safety hazards
  if (
    matchesAnyTerm(combined, [
      'spark',
      'sparks',
      'sparking',
      'live wire',
      'electric wire',
      'high-voltage',
      'high voltage',
      'power line',
      'electrocution',
      'electric shock',
      'short circuit',
      'exposed cable',
      'snapped wire',
      'bijli',
      'taar',
      'करंट',
      'चिंगारी',
      'वीज',
    ])
  ) {
    score += 34
    factors.push('+34 Electrical / Live Wire Hazard')
  }

  if (
    matchesAnyTerm(combined, [
      'open manhole',
      'missing cover',
      'without cover',
      'cave-in',
      'cave in',
      'collapsed',
      'sinkhole',
      'gushing',
      'rupture',
      'dhans',
      'khula manhole',
      'khula gaddha',
      'धंस',
      'गटर खुला',
    ])
  ) {
    score += 32
    factors.push('+32 Collapse / Open Drain Hazard')
  }

  if (
    matchesAnyTerm(combined, [
      'rebar',
      'iron rod',
      'sariya',
      'accident',
      'injured',
      'injury',
      'crash',
      'rollover',
      'skid',
      'slip',
      'fall',
      'fell',
      'gir',
      'takkar',
      'अपघात',
      'हादसा',
      'दुर्घटना',
      'விபத்து',
      'ప్రమాదం',
      'ಅಪಘಾತ',
    ])
  ) {
    score += 24
    factors.push('+24 Collision / Exposed Metal Risk')
  }

  // High-severity physical scale across Indian state languages
  const negatedDeep = matchesAnyTerm(combined, ['not deep', 'not big', 'not large', 'not severe'])
  if (
    !negatedDeep &&
    matchesAnyTerm(combined, [
      'deep',
      'gehra',
      'ghera',
      'huge',
      'massive',
      'crater',
      'severe',
      'giant',
      'big',
      'large',
      'bahut bada',
      'bada',
      'motha',
      'dodda',
      'periya',
      'pedda',
      'गहरा',
      'बड़ा',
      'मोठा',
      'खोल',
      'ದೊಡ್ಡ',
      'பெரிய',
      'పెద్ద',
      'বড়',
      'મોટો',
      'വലിയ',
      'ਵੱਡਾ',
      'ବଡ଼',
      'ডাঙৰ',
    ])
  ) {
    score += 16
    factors.push('+16 Deep / Large Scale')
  }

  // Waterlogging / visibility masking across Indian state languages
  if (
    !matchesAnyTerm(combined, ['no water', 'not flooded', 'dry']) &&
    matchesAnyTerm(combined, [
      'waterlog',
      'waterlogged',
      'water logging',
      'flood',
      'flooded',
      'submerged',
      'stagnant',
      'rainwater',
      'rain',
      'barish',
      'paani',
      'pani',
      'jalbharav',
      'water',
      'पानी',
      'पाणी',
      'साचले',
      'भरलां',
      'जलभराव',
      'ನೀರು',
      'தண்ணீர்',
      'నీరు',
      'জল',
      'પાણી',
      'വെള്ളം',
      'ਪਾਣੀ',
      'ପାଣି',
      'পানী',
      'آب',
    ])
  ) {
    score += 12
    factors.push('+12 Water / Visibility Masking')
  }

  // High-traffic / vulnerable corridor across Indian state languages
  if (
    matchesAnyTerm(combined, [
      'highway',
      'main road',
      'arterial',
      'metro',
      'school',
      'hospital',
      'bus stop',
      'signal',
      'junction',
      'crossing',
      'footpath',
      'sidewalk',
      'two-wheeler',
      'bike',
      'scooter',
      'pedestrian',
      'night',
      'dark',
      'andhera',
      'मुख्य रस्ता',
      'मुख्य रस्त्यावर',
      'मुख्य सड़क',
      'मुख्य मार्ग',
      'பிரதான சாலை',
      'ప్రధాన రహదారి',
      'मूल रास्ता',
      'મુખ્ય રસ્તા',
      'പ്രധാന റോഡ്',
      'ਮੁੱਖ ਸੜਕ',
    ])
  ) {
    score += 12
    factors.push('+12 High-Traffic / Vulnerable Zone')
  }

  // Explicit urgency / blockage
  if (
    !matchesAnyTerm(combined, ['not urgent', 'not blocking']) &&
    matchesAnyTerm(combined, [
      'urgent',
      'urgently',
      'immediately',
      'emergency',
      'critical',
      'dangerous',
      'hazard',
      'khatarnak',
      'blocked',
      'obstructing',
      'jaldi',
      'imminent',
      'धोकादायक',
      'आपात्कालीन',
      'खतरनाक',
      'ஆபத்து',
      'ಅಪಾಯ',
      'বিপদ',
    ])
  ) {
    score += 10
    factors.push('+10 Urgent / Lane Blocked')
  }

  // Minor / mild / cosmetic diminishers
  if (
    matchesAnyTerm(combined, [
      'small',
      'minor',
      'slight',
      'tiny',
      'little',
      'shallow',
      'chota',
      'chhota',
      'thoda',
      'halka',
      'faded',
      'paint',
      'flicker',
      'flickering',
      'cosmetic',
      'side street',
      'low risk',
      'लहान',
      'छोटा',
    ])
  ) {
    score -= 16
    factors.push('-16 Minor / Low-Impact Indicator')
  }

  if (matchesAnyTerm(combined, ['not urgent', 'whenever', 'routine', 'maintenance'])) {
    score -= 10
    factors.push('-10 Routine / Non-Urgent')
  }

  if (photoCount > 0) {
    score += 4
    factors.push('+4 Photo Verified')
  }

  if (clarification.trim().length > 3) {
    score += 2
    factors.push('+2 Landmark Clarified')
  }

  const finalScore = Math.max(12, Math.min(98, Math.round(score)))

  let label: UrgencyAssessment['label'] = 'Low Risk'
  let sla = '3–5 Days'
  if (finalScore >= 88) {
    label = 'Immediate'
    sla = '< 4h'
  } else if (finalScore >= 70) {
    label = 'High Risk'
    sla = '< 24h'
  } else if (finalScore >= 40) {
    label = 'Medium'
    sla = '48–72h'
  }

  return { score: finalScore, label, sla, factors }
}

export function deriveWardLabel(location: string, city?: string, state?: string): string {
  const lower = location.toLowerCase()
  if (lower.includes('indiranagar') || lower.includes('bengaluru') || lower.includes('bangalore')) {
    return 'Ward 112 • BBMP East Zone'
  }
  const region = [city, state].filter((p) => p && p.trim()).join(', ')
  if (region) return `Municipal Triage • ${region}`
  return 'Municipal Ward Triage'
}

export function createNewCivicReport(params: {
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
}): CivicReport {
  const fullLocation = params.clarification
    ? `${params.location} (${params.clarification})`
    : params.location
  const demo = createDemoTicket(params.rawTranscript, fullLocation)

  const category = params.category ?? detectCategoryFromText(params.rawTranscript)
  const assessment = assessCivicUrgency(
    category,
    params.rawTranscript,
    params.clarification ?? '',
    params.photos?.length ?? 0,
  )
  const score = params.urgencyScore ?? assessment.score
  const urgencyLabel: CivicReport['urgencyLabel'] =
    score >= 88
      ? 'Immediate'
      : score >= 70
        ? 'High Risk'
        : score >= 40
          ? 'Medium'
          : 'Low Risk'

  const cleanTitle =
    params.title?.trim() ||
    (params.rawTranscript.trim().length > 58
      ? `${params.rawTranscript.trim().slice(0, 55)}...`
      : params.rawTranscript.trim() || 'Voice Civic Hazard Report')

  const attachedPhotos = params.photos?.filter(Boolean) ?? []
  const primaryPhoto = attachedPhotos[0] ?? ''
  const wardLabel = deriveWardLabel(fullLocation, params.city, params.state)

  return {
    id: demo.reference,
    title: cleanTitle,
    category,
    status: 'submitted',
    statusLabel: 'Submitted',
    location: fullLocation,
    ward: wardLabel,
    coordinates: params.coordinates || 'Manual Address',
    rawTranscript: params.rawTranscript.trim(),
    englishTranslation: (params.englishTranslation ?? params.rawTranscript).trim(),
    languageLabel: params.languageLabel,
    confidence: params.confidence || '98.4%',
    urgencyScore: score,
    urgencyLabel,
    aiAssessment:
      params.aiAssessment?.trim() ||
      `Voice-captured ${category} report parsed and geo-anchored at ${fullLocation}.`,
    dispatchUpdate: `Queued in ${wardLabel} for field unit assignment.`,
    eta: assessment.sla,
    createdAt: demo.createdAt,
    relativeTime: 'Just now',
    source: 'NagarVoice Voice Capture',
    audioDuration: params.audioDuration || '00:00',
    photoUrl: primaryPhoto,
    photos: attachedPhotos,
    photoId: attachedPhotos.length ? `#EVD-${demo.reference.slice(-4)}` : '',
    isUserCreated: true,
    timeline: [
      {
        title: 'Voice Synthesized & Decoded',
        timestamp: formatTicketTime(demo.createdAt),
        description: `Transcript captured (${params.languageLabel}): "${params.rawTranscript.trim()}"`,
        state: 'done',
      },
      {
        title: 'Location & Evidence Logged',
        timestamp: formatTicketTime(demo.createdAt),
        description: `Address locked at ${fullLocation}.${attachedPhotos.length ? ` ${attachedPhotos.length} photo(s) attached.` : ''}`,
        state: 'done',
      },
      {
        title: 'Submitted to Ward Control Room',
        timestamp: 'Active',
        description: 'Report logged and awaiting field engineer dispatch.',
        state: 'active',
      },
    ],
  }
}
