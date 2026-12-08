const p2 = (n: number) => String(n).padStart(2, '0')

/** ASCII local date/time "2026-12-07 14:05" (safe for PDF fonts and file names). */
export function fmtDateTime(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

export function fmtDate(ms: number): string {
  return fmtDateTime(ms).slice(0, 10)
}
