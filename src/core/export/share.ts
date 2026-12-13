import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (e) {
    console.error('Copy failed', e)
    return false
  }
}

/** Opens the phone's share sheet. Nothing is sent anywhere until the user picks a target. */
export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text })
      return 'shared'
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ title, text })
      return 'shared'
    }
    return (await copyText(text)) ? 'copied' : 'failed'
  } catch (e) {
    // the user closing the share sheet is not an error
    if (e instanceof Error && /cancel|abort/i.test(`${e.name} ${e.message}`)) return 'shared'
    console.error('Share failed', e)
    return 'failed'
  }
}
