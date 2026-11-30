import {
  assessCivicUrgency,
  detectCategoryFromText,
  type UrgencyAssessment,
} from '../data/reportsStore.ts'

export interface ProcessedCivicComplaint {
  category: string
  generatedTitle: string
  structuredDescription: string
  locationMentions: string[]
  severityIndicators: string[]
  urgency: UrgencyAssessment
  missingInformation: string[]
  clarificationQuestion: string | null
}

const LOCATION_PATTERNS: RegExp[] = [
  /\b(?:\d+(?:st|nd|rd|th)\s+(?:main|cross|stage|phase|sector|block|lane|avenue|feet\s+road|feet\s+rd)|[A-Z][a-zA-Z0-9\s]{1,24}\s+(?:road|rd|street|st|lane|nagar|layout|junction|flyover|bridge|chowk|marg|highway))\b/gi,
  /\b(?:metro\s+pillar\s*\d+|pillar\s*(?:no\.?\s*)?\d+|gate\s*(?:no\.?\s*)?\d+|bus\s+stop|traffic\s+signal|school|hospital|clinic|bakery|circle|crossroad|underpass|overpass|footpath|sidewalk)\b/gi,
  /(?:मुख्य\s*(?:सड़क|रस्ता|मार्ग)|मेट्रो\s*पिलर\s*\d*|चौराहा|स्कूल|अस्पताल|बस\s*स्टॉप|फुटपाथ)/g,
]

function extractLocationMentions(text: string): string[] {
  const seen = new Map<string, string>()
  for (const pattern of LOCATION_PATTERNS) {
    pattern.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = pattern.exec(text)) !== null) {
      const val = match[0].replace(/\s+/g, ' ').trim()
      if (val.length < 3) continue
      const key = val.toLowerCase()
      if (!seen.has(key)) seen.set(key, val)
    }
  }
  return Array.from(seen.values()).slice(0, 5)
}

function buildComplaintTitle(category: string, transcript: string, locations: string[]): string {
  const clean = transcript.trim()
  if (!clean) return `${category} Report`

  const firstLoc = locations[0]
  if (clean.length <= 54) {
    return clean
  }

  // Prefer concise category + primary landmark when transcript is verbose
  if (firstLoc && /^[\x20-\x7E]+$/.test(firstLoc)) {
    const prefix = `${category} near ${firstLoc}`
    if (prefix.length <= 58) return prefix
  }

  return `${clean.slice(0, 52).trimEnd()}...`
}

function detectMissingInformation(params: {
  transcript: string
  clarification: string
  locationMentions: string[]
  addressStreet?: string
  photoCount: number
  urgency: UrgencyAssessment
}): { missing: string[]; question: string | null; isHindi: boolean } {
  const { transcript, clarification, locationMentions, addressStreet, photoCount, urgency } = params
  const combined = `${transcript} ${clarification}`.trim()
  const isHindi = /[\u0900-\u097F]/.test(combined)
  const missing: string[] = []

  const hasSpecificLandmark =
    locationMentions.length > 0 ||
    clarification.trim().length > 3 ||
    Boolean(addressStreet && addressStreet.trim().length > 3)

  if (!locationMentions.length && !clarification.trim()) {
    missing.push(
      addressStreet?.trim()
        ? 'Nearest shop, pillar, or cross-street landmark in description'
        : 'Exact street, landmark, or intersection',
    )
  }

  const hasScaleOrDuration =
    /\b(?:deep|wide|cm|ft|feet|inch|knee|ankle|days|hours|morning|night|since|massive|small|minor|spark|open|broken|blocked)\b/i.test(
      combined,
    ) || /(?:गहरा|बड़ा|मोठा|खोल|दिन|घंटे|पानी|करंट|चिंगारी)/.test(combined)

  if (!hasScaleOrDuration) {
    missing.push('Severity, size, or how long the issue has persisted')
  }

  if (photoCount === 0) {
    missing.push('Photo evidence (optional, helps prioritize crew dispatch)')
  }

  let question: string | null = null
  if (!locationMentions.length && !clarification.trim()) {
    question = isHindi
      ? 'मरम्मत दल को सटीक स्थान खोजने के लिए नज़दीकी दुकान, पिलर नंबर या चौराहा बताएं?'
      : 'Which nearest landmark, pillar number, shop, or cross-street should field engineers look for?'
  } else if (!hasScaleOrDuration && urgency.score < 75) {
    question = isHindi
      ? 'क्या यह समस्या ट्रैफ़िक या पैदल चलने वालों के लिए मार्ग रोक रही है, और यह कितने समय से है?'
      : 'Is the hazard blocking traffic/pedestrian flow, and roughly how large or deep is it?'
  } else if (!hasSpecificLandmark) {
    question = isHindi
      ? 'कृपया सटीक लेन या गली का विवरण जोड़ें।'
      : 'Can you confirm which lane side or exact intersection is affected?'
  }

  return { missing, question, isHindi }
}

export function processCivicTranscript(params: {
  transcript: string
  clarification?: string
  addressStreet?: string
  addressCity?: string
  photoCount?: number
  overrideCategory?: string
}): ProcessedCivicComplaint {
  const cleanTranscript = params.transcript.trim()
  const cleanClarification = (params.clarification ?? '').trim()
  const category = params.overrideCategory || detectCategoryFromText(cleanTranscript)
  const locationMentions = extractLocationMentions(`${cleanTranscript} ${cleanClarification}`)
  const urgency = assessCivicUrgency(
    category,
    cleanTranscript,
    cleanClarification,
    params.photoCount ?? 0,
  )

  const severityIndicators = urgency.factors.filter(
    (f) => !f.startsWith('Base (') && !f.startsWith('Enter or speak'),
  )

  const { missing, question } = detectMissingInformation({
    transcript: cleanTranscript,
    clarification: cleanClarification,
    locationMentions,
    addressStreet: params.addressStreet,
    photoCount: params.photoCount ?? 0,
    urgency,
  })

  const generatedTitle = buildComplaintTitle(category, cleanTranscript, locationMentions)
  const zoneNote = [params.addressStreet, params.addressCity].filter((v) => v?.trim()).join(', ')
  const locClause =
    locationMentions.length > 0
      ? `Mentioned landmarks: ${locationMentions.join(', ')}.`
      : zoneNote
        ? `Pinned location: ${zoneNote}.`
        : 'Location pin pending confirmation.'

  const structuredDescription = cleanTranscript
    ? `${category} grievance reported (${urgency.label}, SLA ${urgency.sla}). Details: "${cleanTranscript}"${
        cleanClarification ? ` Clarification: ${cleanClarification}.` : ''
      } ${locClause}`
    : ''

  return {
    category,
    generatedTitle,
    structuredDescription,
    locationMentions,
    severityIndicators,
    urgency,
    missingInformation: missing,
    clarificationQuestion: question,
  }
}
