import { Capacitor } from '@capacitor/core'
import { Haptics } from '@capacitor/haptics'

export interface AlertOutput {
  audio: boolean
  voice: boolean
  vibration: boolean
}

let ctx: AudioContext | null = null

/** Browsers/WebViews only allow sound after a tap, so we prepare the audio engine on the first touch. */
export function primeAudio(): void {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
  } catch (e) {
    console.error('Audio prepare failed', e)
  }
}

export function installAudioPrimer(): void {
  if (typeof window !== 'undefined') window.addEventListener('pointerdown', primeAudio, { passive: true })
}

function beep(): void {
  primeAudio()
  if (!ctx) return
  const c = ctx
  const t0 = c.currentTime
  ;[0, 0.28].forEach((offset) => {
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = 'square'
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, t0 + offset)
    gain.gain.exponentialRampToValueAtTime(0.4, t0 + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.22)
    osc.connect(gain).connect(c.destination)
    osc.start(t0 + offset)
    osc.stop(t0 + offset + 0.25)
  })
}

export function voiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

function speak(text: string): void {
  if (!voiceSupported()) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 1
    u.volume = 1
    window.speechSynthesis.speak(u)
  } catch (e) {
    console.error('Speech failed', e)
  }
}

async function vibrate(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) await Haptics.vibrate({ duration: 600 })
    else navigator.vibrate?.([300, 150, 300])
  } catch (e) {
    console.error('Vibration failed', e)
  }
}

/** Plays the chosen alert types once. Returns false if nothing is switched on. */
export function playAlert(o: AlertOutput, spokenText: string): boolean {
  if (!o.audio && !o.voice && !o.vibration) return false
  if (o.audio) beep()
  if (o.vibration) void vibrate()
  if (o.voice) setTimeout(() => speak(spokenText), o.audio ? 650 : 0)
  return true
}
