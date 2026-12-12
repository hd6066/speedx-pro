import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'

export interface InstalledVersion {
  version: string
  build: string | null
}

export async function getInstalledVersion(): Promise<InstalledVersion> {
  if (Capacitor.isNativePlatform()) {
    const info = await App.getInfo()
    return { version: info.version, build: info.build }
  }
  return { version: __APP_VERSION__, build: null }
}

/** On Android the APK downloads through the browser; the user then taps it to install. */
export async function openExternal(url: string): Promise<void> {
  if (Capacitor.isNativePlatform()) await Browser.open({ url })
  else window.open(url, '_blank', 'noopener')
}
