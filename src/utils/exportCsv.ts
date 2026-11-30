const FORMULA_PREFIX = /^[=+\-@\t\r]/

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '')
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: unknown[][],
): boolean {
  try {
    const csvLines = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
    ]
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}
