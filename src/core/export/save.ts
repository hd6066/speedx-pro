import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/**
 * Android: writes the file to the app cache and opens the share sheet (save to Drive/Files, send, etc.).
 * Browser: downloads the file. The data never leaves the device unless the user picks a share target.
 */
export async function exportFile(name: string, mime: string, data: string | ArrayBuffer): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile(
      typeof data === 'string'
        ? { path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 }
        : { path: name, data: toBase64(data), directory: Directory.Cache },
    )
    const { uri } = await Filesystem.getUri({ path: name, directory: Directory.Cache })
    await Share.share({ title: name, files: [uri], dialogTitle: 'SpeedX Pro export' })
    return 'shared'
  }
  const url = URL.createObjectURL(new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}
