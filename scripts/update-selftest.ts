// Run: node --experimental-strip-types scripts/update-selftest.ts   (Node 22.6+)
import { isNewer, parseVersion } from '../src/core/update/version.ts'
import { checkForUpdate } from '../src/core/update/check.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }

ok('parse v-prefix', parseVersion('v1.2.3')?.join('.') === '1.2.3')
ok('parse suffix ignored', parseVersion('0.3.0-dev')?.join('.') === '0.3.0')
ok('parse garbage', parseVersion('latest') === null)
ok('0.2.0 > 0.1.9', isNewer('v0.2.0', '0.1.9'))
ok('0.10.0 > 0.9.0 (numeric, not text)', isNewer('0.10.0', '0.9.0'))
ok('1.0 equals 1.0.0', !isNewer('1.0', '1.0.0') && !isNewer('1.0.0', '1.0'))
ok('older is not newer', !isNewer('0.1.0', '0.2.0'))
ok('same version is not newer', !isNewer('v0.2.0', '0.2.0'))
ok('dev build of same core is not newer', !isNewer('0.2.0', '0.2.0-dev'))
ok('garbage is never newer', !isNewer('abc', '0.1.0') && !isNewer('0.2.0', 'abc'))

const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch
const release = {
  tag_name: 'v0.3.0', html_url: 'https://github.com/o/r/releases/tag/v0.3.0', body: 'Naye features', published_at: '2026-12-12T00:00:00Z',
  assets: [{ name: 'notes.txt', browser_download_url: 'https://x/notes.txt' }, { name: 'speedx-pro.apk', browser_download_url: 'https://x/speedx-pro.apk' }],
}
{
  const r = await checkForUpdate('0.1.0', 'o/r', reply(200, release))
  ok('newer release -> available', r.kind === 'available')
  ok('apk asset found', r.kind === 'available' && r.release.apkUrl === 'https://x/speedx-pro.apk')
  ok('notes and version', r.kind === 'available' && r.release.version === '0.3.0' && r.release.notes === 'Naye features')
}
ok('same version -> up to date', (await checkForUpdate('0.3.0', 'o/r', reply(200, release))).kind === 'up-to-date')
{
  const r = await checkForUpdate('0.1.0', 'o/r', reply(200, { ...release, assets: [] }))
  ok('no apk asset -> still available, no url', r.kind === 'available' && r.release.apkUrl === null)
}
{
  const r = await checkForUpdate('0.1.0', 'o/r', reply(404, {}))
  ok('404 (private repo / no release)', r.kind === 'error' && r.reason === 'not-found')
}
{
  const r = await checkForUpdate('0.1.0', 'o/r', reply(403, {}))
  ok('403 -> rate limit', r.kind === 'error' && r.reason === 'rate-limit')
}
{
  const r = await checkForUpdate('0.1.0', 'o/r', reply(500, {}))
  ok('500 -> bad response', r.kind === 'error' && r.reason === 'bad-response')
}
{
  const r = await checkForUpdate('0.1.0', 'o/r', reply(200, { tag_name: 'nightly' }))
  ok('bad tag -> bad response', r.kind === 'error' && r.reason === 'bad-response')
}
{
  const r = await checkForUpdate('0.1.0', 'o/r', (async () => { throw new TypeError('network') }) as unknown as typeof fetch)
  ok('network failure -> offline', r.kind === 'error' && r.reason === 'offline')
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
