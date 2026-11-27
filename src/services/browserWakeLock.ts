export type BrowserWakeLockStatus = 'unsupported' | 'inactive' | 'active' | 'error'

export interface BrowserWakeLockController {
  status: BrowserWakeLockStatus
  error: string
  request: () => Promise<void>
  release: () => Promise<void>
}

let wakeLockSentinel: WakeLockSentinel | null = null

export function isBrowserWakeLockSupported(): boolean {
  return 'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function'
}

export async function acquireBrowserWakeLock(): Promise<void> {
  if (!isBrowserWakeLockSupported()) throw new Error('Screen Wake Lock is not supported by this browser.')
  if (wakeLockSentinel && !wakeLockSentinel.released) return
  wakeLockSentinel = await navigator.wakeLock.request('screen')
}

export async function releaseBrowserWakeLock(): Promise<void> {
  if (!wakeLockSentinel || wakeLockSentinel.released) return
  await wakeLockSentinel.release()
  wakeLockSentinel = null
}

export function browserWakeLockIsActive(): boolean {
  return Boolean(wakeLockSentinel && !wakeLockSentinel.released)
}
