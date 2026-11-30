export type CitizenUser = {
  id: string
  fullName: string
  contact: string
  city: string
  state: string
  createdAt: string
}

type StoredCitizenRecord = CitizenUser & {
  salt: string
  passwordHash: string
}

const USERS_KEY = 'suno.nagarvoice.users.v1'
const SESSION_KEY = 'suno.nagarvoice.session.v1'
const ADMIN_SESSION_KEY = 'suno.nagarvoice.admin.v1'

const VALID_ADMIN_IDS = new Set(['admin', 'officer@bbmp.gov.in', 'ward112'])
const EXPECTED_ADMIN_PIN =
  (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_ADMIN_PIN ??
  '1120'

export function isReservedAdminId(id: string): boolean {
  return VALID_ADMIN_IDS.has(id.trim().toLowerCase())
}

export function verifyAdminCredentials(
  id: string,
  pin: string,
): { ok: true; officerName: string; ward: string } | { ok: false; error: string } {
  const cleanId = id.trim().toLowerCase()
  const cleanPin = pin.trim()
  if (VALID_ADMIN_IDS.has(cleanId) && cleanPin === EXPECTED_ADMIN_PIN) {
    return { ok: true, officerName: 'Officer R. Nair', ward: 'Ward 112 - Indiranagar East' }
  }
  return {
    ok: false,
    error: 'Invalid Officer ID or Access PIN. Verify your municipal credentials and try again.',
  }
}

function createSalt(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const payload = `${salt}:${password}`
  if (globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload)
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded)
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  // Deterministic fallback for non-secure contexts
  let hash = 2166136261
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `fnv-${(hash >>> 0).toString(16)}`
}

function loadUsers(): StoredCitizenRecord[] {
  try {
    const raw = window.localStorage.getItem(USERS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (u): u is StoredCitizenRecord =>
        Boolean(u) &&
        typeof u === 'object' &&
        typeof (u as StoredCitizenRecord).id === 'string' &&
        typeof (u as StoredCitizenRecord).contact === 'string' &&
        typeof (u as StoredCitizenRecord).passwordHash === 'string',
    )
  } catch {
    return []
  }
}

function saveUsers(users: StoredCitizenRecord[]): boolean {
  try {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(users))
    return true
  } catch {
    return false
  }
}

export function loadCitizenSession(): CitizenUser | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as CitizenUser).id === 'string' &&
      typeof (parsed as CitizenUser).fullName === 'string'
    ) {
      return parsed as CitizenUser
    }
  } catch {
    // Ignore
  }
  return null
}

export function saveCitizenSession(user: CitizenUser | null) {
  try {
    if (user) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(user))
    } else {
      window.localStorage.removeItem(SESSION_KEY)
    }
  } catch {
    // Ignore
  }
}

export function loadAdminSession(): string | null {
  try {
    const val = window.sessionStorage.getItem(ADMIN_SESSION_KEY)
    return val && val.trim() ? val : null
  } catch {
    return null
  }
}

export function saveAdminSession(officerName: string | null) {
  try {
    if (officerName) {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, officerName)
    } else {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY)
    }
  } catch {
    // Ignore
  }
}

export async function signUpCitizen(params: {
  fullName: string
  contact: string
  password: string
  city: string
  state: string
}): Promise<{ ok: true; user: CitizenUser } | { ok: false; error: string }> {
  const fullName = params.fullName.trim()
  const contact = params.contact.trim().toLowerCase()
  const password = params.password
  const city = params.city.trim() || 'Bengaluru'
  const state = params.state.trim() || 'Karnataka'

  if (!fullName) return { ok: false, error: 'Please enter your full name.' }
  if (!contact || contact.length < 5)
    return { ok: false, error: 'Please enter a valid email address or mobile number.' }
  if (isReservedAdminId(contact)) {
    return { ok: false, error: 'This identifier is reserved. Please use your personal email or mobile.' }
  }
  if (password.length < 4)
    return { ok: false, error: 'Password must be at least 4 characters long.' }

  const users = loadUsers()
  if (users.some((u) => u.contact === contact)) {
    return {
      ok: false,
      error: 'An account with this email or mobile already exists. Please sign in.',
    }
  }

  const salt = createSalt()
  const passwordHash = await hashPassword(password, salt)

  const newRecord: StoredCitizenRecord = {
    id: `CIT-${Date.now().toString(36).toUpperCase()}`,
    fullName,
    contact,
    city,
    state,
    createdAt: new Date().toISOString(),
    salt,
    passwordHash,
  }

  if (!saveUsers([...users, newRecord])) {
    return { ok: false, error: 'Could not save account in browser storage.' }
  }

  const publicUser: CitizenUser = {
    id: newRecord.id,
    fullName: newRecord.fullName,
    contact: newRecord.contact,
    city: newRecord.city,
    state: newRecord.state,
    createdAt: newRecord.createdAt,
  }
  saveCitizenSession(publicUser)
  return { ok: true, user: publicUser }
}

export async function signInCitizen(params: {
  contact: string
  password: string
}): Promise<{ ok: true; user: CitizenUser } | { ok: false; error: string }> {
  const contact = params.contact.trim().toLowerCase()
  const password = params.password

  if (!contact || !password) {
    return { ok: false, error: 'Enter your email or mobile number and password.' }
  }

  const users = loadUsers()
  const found = users.find((u) => u.contact === contact)
  if (!found) {
    return {
      ok: false,
      error: 'No account found for this email/mobile. Create an account in Sign Up.',
    }
  }

  const expectedHash = await hashPassword(password, found.salt || '')
  if (expectedHash !== found.passwordHash) {
    return {
      ok: false,
      error: 'Incorrect password. Please try again.',
    }
  }

  const publicUser: CitizenUser = {
    id: found.id,
    fullName: found.fullName,
    contact: found.contact,
    city: found.city,
    state: found.state,
    createdAt: found.createdAt,
  }
  saveCitizenSession(publicUser)
  return { ok: true, user: publicUser }
}

export async function updateCitizenProfile(params: {
  id: string
  fullName: string
  contact: string
  city: string
  state: string
  newPassword?: string
}): Promise<{ ok: true; user: CitizenUser } | { ok: false; error: string }> {
  const fullName = params.fullName.trim()
  const contact = params.contact.trim().toLowerCase()
  const city = params.city.trim() || 'Bengaluru'
  const state = params.state.trim() || 'Karnataka'
  const newPassword = params.newPassword ?? ''

  if (!fullName) return { ok: false, error: 'Please enter your full name.' }
  if (!contact || contact.length < 5) {
    return { ok: false, error: 'Please enter a valid email address or mobile number.' }
  }
  if (newPassword && newPassword.length < 4) {
    return { ok: false, error: 'New password must be at least 4 characters long.' }
  }

  const users = loadUsers()
  const idx = users.findIndex((u) => u.id === params.id)
  if (idx === -1) {
    return { ok: false, error: 'Account record could not be found. Please sign in again.' }
  }
  if (users.some((u) => u.id !== params.id && u.contact === contact)) {
    return {
      ok: false,
      error: 'Another account already uses this email or mobile number.',
    }
  }

  const existing = users[idx]
  let salt = existing.salt
  let passwordHash = existing.passwordHash
  if (newPassword) {
    salt = createSalt()
    passwordHash = await hashPassword(newPassword, salt)
  }

  const updatedRecord: StoredCitizenRecord = {
    ...existing,
    fullName,
    contact,
    city,
    state,
    salt,
    passwordHash,
  }
  const nextUsers = [...users]
  nextUsers[idx] = updatedRecord

  if (!saveUsers(nextUsers)) {
    return { ok: false, error: 'Could not save profile changes in browser storage.' }
  }

  const publicUser: CitizenUser = {
    id: updatedRecord.id,
    fullName: updatedRecord.fullName,
    contact: updatedRecord.contact,
    city: updatedRecord.city,
    state: updatedRecord.state,
    createdAt: updatedRecord.createdAt,
  }
  saveCitizenSession(publicUser)
  return { ok: true, user: publicUser }
}
