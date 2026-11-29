const storagePrefix = 'suno.demo-ticket.v1.'
const receivedStatus = 'Received — demo only'
const referencePattern = /^SUNO-[0-9A-F]{6}-[0-9A-F]{6}$/

export type DemoTicket = {
  reference: string
  createdAt: string
  issue: string
  location: string
  status: typeof receivedStatus
}

const ticketTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
})

export function createDemoTicket(issue: string, location: string): DemoTicket {
  const randomBytes = globalThis.crypto.getRandomValues(new Uint8Array(6))
  const code = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()

  return {
    reference: `SUNO-${code.slice(0, 6)}-${code.slice(6)}`,
    createdAt: new Date().toISOString(),
    issue: issue.trim(),
    location: location.trim(),
    status: receivedStatus,
  }
}

function isDemoTicket(value: unknown, key: string): value is DemoTicket {
  if (!value || typeof value !== 'object') return false

  const ticket = value as Partial<DemoTicket>
  if (
    typeof ticket.reference !== 'string' ||
    !referencePattern.test(ticket.reference) ||
    key !== storagePrefix + ticket.reference ||
    typeof ticket.createdAt !== 'string' ||
    typeof ticket.issue !== 'string' ||
    !ticket.issue.trim() ||
    typeof ticket.location !== 'string' ||
    !ticket.location.trim() ||
    ticket.status !== receivedStatus
  ) return false

  const timestamp = Date.parse(ticket.createdAt)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === ticket.createdAt
}

export function loadDemoTickets(): DemoTicket[] {
  const tickets: DemoTicket[] = []

  try {
    const storage = window.localStorage
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)
      if (!key?.startsWith(storagePrefix)) continue

      try {
        const saved = storage.getItem(key)
        if (saved === null) continue

        const ticket: unknown = JSON.parse(saved)
        if (isDemoTicket(ticket, key)) tickets.push(ticket)
      } catch {
        // Skip unreadable entries and keep any valid tickets.
      }
    }
  } catch {
    // The browser may disable storage.
  }

  return tickets.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

export function saveDemoTicket(ticket: DemoTicket): boolean {
  try {
    window.localStorage.setItem(storagePrefix + ticket.reference, JSON.stringify(ticket))
    return true
  } catch {
    return false
  }
}

export function formatTicketTime(iso: string): string {
  return `${ticketTimeFormatter.format(new Date(iso))} IST`
}
