import { isNewer, parseVersion } from './version.ts'

export interface ReleaseInfo {
  version: string
  tag: string
  apkUrl: string | null
  pageUrl: string
  notes: string
  publishedAt: string
}

export type UpdateErrorReason = 'offline' | 'not-found' | 'rate-limit' | 'bad-response'

export type UpdateCheck =
  | { kind: 'up-to-date'; latest: string }
  | { kind: 'available'; release: ReleaseInfo }
  | { kind: 'error'; reason: UpdateErrorReason }

interface GithubRelease {
  tag_name?: unknown
  html_url?: unknown
  body?: unknown
  published_at?: unknown
  assets?: { name?: unknown; browser_download_url?: unknown }[]
}

const TIMEOUT_MS = 10_000

/**
 * Asks GitHub for the newest release and compares it with the installed version.
 * Only the repository name is sent. No location or trip data ever leaves the phone.
 */
export async function checkForUpdate(installed: string, repo: string, fetchFn: typeof fetch = fetch): Promise<UpdateCheck> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  let res: Response
  try {
    res = await fetchFn(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: ctrl.signal,
    })
  } catch {
    return { kind: 'error', reason: 'offline' }
  } finally {
    clearTimeout(timer)
  }

  if (res.status === 404) return { kind: 'error', reason: 'not-found' }
  if (res.status === 403 || res.status === 429) return { kind: 'error', reason: 'rate-limit' }
  if (!res.ok) return { kind: 'error', reason: 'bad-response' }

  let data: GithubRelease
  try {
    data = (await res.json()) as GithubRelease
  } catch {
    return { kind: 'error', reason: 'bad-response' }
  }
  const tag = typeof data.tag_name === 'string' ? data.tag_name : ''
  if (!parseVersion(tag)) return { kind: 'error', reason: 'bad-response' }

  const version = tag.replace(/^v/, '')
  if (!isNewer(tag, installed)) return { kind: 'up-to-date', latest: version }

  const apk = (data.assets ?? []).find((a) => typeof a.name === 'string' && a.name.endsWith('.apk'))
  return {
    kind: 'available',
    release: {
      version,
      tag,
      apkUrl: apk && typeof apk.browser_download_url === 'string' ? apk.browser_download_url : null,
      pageUrl: typeof data.html_url === 'string' ? data.html_url : `https://github.com/${repo}/releases`,
      notes: typeof data.body === 'string' ? data.body.slice(0, 600) : '',
      publishedAt: typeof data.published_at === 'string' ? data.published_at : '',
    },
  }
}
