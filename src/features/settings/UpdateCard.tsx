import { useEffect, useState } from 'react'
import { Card } from '../../ui/PageShell'
import { UPDATE_REPO } from '../../core/update/config'
import { checkForUpdate, type UpdateCheck, type UpdateErrorReason } from '../../core/update/check'
import { getInstalledVersion, openExternal, type InstalledVersion } from '../../core/update/platform'

const ERROR_TEXT: Record<UpdateErrorReason, string> = {
  offline: 'Internet nahi mila ya GitHub tak pahunch nahi paye. Net check karke dobara try karein.',
  'not-found': 'Koi release nahi mili. Ya to abhi tak koi APK release nahi hui, ya repository private hai (update ke liye public honi chahiye).',
  'rate-limit': 'GitHub ne abhi request rok di hai. Thodi der baad dobara try karein.',
  'bad-response': 'GitHub se aaya jawab samajh nahi aaya. Baad mein dobara try karein.',
}

export function UpdateCard() {
  const [installed, setInstalled] = useState<InstalledVersion | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<UpdateCheck | null>(null)
  const [opened, setOpened] = useState(false)

  useEffect(() => {
    getInstalledVersion().then(setInstalled).catch((e) => console.error('Version read failed', e))
  }, [])

  const check = async () => {
    if (!installed) return
    setBusy(true)
    setResult(null)
    setOpened(false)
    try {
      setResult(await checkForUpdate(installed.version, UPDATE_REPO))
    } finally {
      setBusy(false)
    }
  }

  const open = async (url: string) => {
    try {
      await openExternal(url)
      setOpened(true)
    } catch (e) {
      console.error('Open failed', e)
    }
  }

  return (
    <Card title="App update">
      <p className="help" style={{ margin: '0 0 10px' }}>
        Installed version: <strong>{installed ? installed.version : '…'}</strong>
        {installed?.build ? ` (build ${installed.build})` : ''}
      </p>

      {result?.kind === 'up-to-date' && <p className="help">Aap latest version (v{result.latest}) chala rahe hain.</p>}
      {result?.kind === 'error' && <p className="help error">{ERROR_TEXT[result.reason]}</p>}

      {result?.kind === 'available' && (
        <div className="update-box">
          <div className="update-title">Naya version v{result.release.version} available hai</div>
          {result.release.notes && <pre className="update-notes">{result.release.notes}</pre>}
          <div className="btn-row">
            {result.release.apkUrl ? (
              <button className="btn primary" onClick={() => void open(result.release.apkUrl!)}>Download update (APK)</button>
            ) : (
              <button className="btn primary" onClick={() => void open(result.release.pageUrl)}>Release page kholein</button>
            )}
          </div>
          {opened && (
            <p className="help" style={{ marginTop: 10 }}>
              Download hone ke baad notification ya Downloads se APK kholkar Install dabayein. Android "Install unknown apps" ki permission maange to browser ke liye Allow karein.
            </p>
          )}
        </div>
      )}

      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn" disabled={busy || !installed} onClick={() => void check()}>
          {busy ? 'Check ho raha hai…' : 'Check for updates'}
        </button>
      </div>
      <p className="help-small" style={{ maxWidth: 'none', marginTop: 8 }}>
        Sirf tab check hota hai jab aap button dabate hain. Isme sirf version ka sawal GitHub ko jaata hai, aapki location ya trips nahi.
      </p>
    </Card>
  )
}
