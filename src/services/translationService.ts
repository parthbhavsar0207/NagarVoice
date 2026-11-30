import { INDIAN_STATE_LANGUAGES } from '../data/indianLanguages.ts'

export interface TranslationOutcome {
  translatedText: string
  source: 'sample' | 'identity' | 'google-gtx' | 'mymemory'
}

export function needsEnglishTranslation(text: string, languageId: string): boolean {
  const clean = text.trim()
  if (!clean) return false
  if (languageId !== 'en-IN') return true
  return /[^\x00-\x7F]/.test(clean)
}

function getIso2Language(code?: string): string {
  if (!code) return 'auto'
  const base = code.split('-')[0]?.toLowerCase()
  return base || 'auto'
}

function findMatchedSampleTranslation(text: string): string | null {
  const normalized = text.trim()
  for (const lang of INDIAN_STATE_LANGUAGES) {
    if (lang.sampleTranscript.trim() === normalized && lang.sampleTranslation.trim()) {
      return lang.sampleTranslation.trim()
    }
  }
  return null
}

export async function translateToEnglish(
  text: string,
  sourceLangCode?: string,
  signal?: AbortSignal,
): Promise<TranslationOutcome> {
  const clean = text.trim()
  if (!clean) {
    return { translatedText: '', source: 'identity' }
  }

  const knownSample = findMatchedSampleTranslation(clean)
  if (knownSample) {
    return { translatedText: knownSample, source: 'sample' }
  }

  const srcIso = getIso2Language(sourceLangCode)
  if (srcIso === 'en' && /^[\x00-\x7F\s.,!?'"()\-/:;]+$/.test(clean)) {
    return { translatedText: clean, source: 'identity' }
  }

  // Primary free browser-CORS translation endpoint
  try {
    const sl = srcIso === 'en' ? 'auto' : srcIso
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
      sl,
    )}&tl=en&dt=t&q=${encodeURIComponent(clean)}`
    const resp = await fetch(url, { signal })
    if (resp.ok) {
      const data = (await resp.json()) as unknown
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = (data[0] as unknown[])
          .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
          .join('')
          .trim()
        if (joined) {
          return { translatedText: joined, source: 'google-gtx' }
        }
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
  }

  // Secondary CORS fallback endpoint (MyMemory requires explicit ISO2 pair)
  const mmLang = srcIso === 'en' || srcIso === 'auto' ? 'hi' : srcIso
  const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(
    mmLang,
  )}|en`
  const mmResp = await fetch(mmUrl, { signal })
  if (!mmResp.ok) {
    throw new Error('Translation service unavailable right now.')
  }
  const mmData = (await mmResp.json()) as {
    responseData?: { translatedText?: string }
  }
  const translated = mmData.responseData?.translatedText?.trim()
  if (!translated) {
    throw new Error('Could not translate this text cleanly. Please check manually.')
  }
  return { translatedText: translated, source: 'mymemory' }
}
