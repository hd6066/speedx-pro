/** "v1.2.3", "1.2.3-dev" -> [1, 2, 3]. Anything that is not a dotted number returns null. */
export function parseVersion(v: string): number[] | null {
  const m = /^v?(\d+(?:\.\d+)*)/.exec(v.trim())
  return m ? m[1].split('.').map(Number) : null
}

/** true only when `latest` is a higher version than `installed`. A "-dev" suffix is ignored. */
export function isNewer(latest: string, installed: string): boolean {
  const a = parseVersion(latest)
  const b = parseVersion(installed)
  if (!a || !b) return false
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0
    const y = b[i] ?? 0
    if (x !== y) return x > y
  }
  return false
}
