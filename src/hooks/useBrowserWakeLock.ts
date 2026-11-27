import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import {
  acquireBrowserWakeLock,
  browserWakeLockIsActive,
  isBrowserWakeLockSupported,
  releaseBrowserWakeLock,
  type BrowserWakeLockStatus,
} from '../services/browserWakeLock'

export function useBrowserWakeLock() {
  const enabled = useAppStore((state) => state.settings.browserWakeLockEnabled)
  const [status, setStatus] = useState<BrowserWakeLockStatus>(() =>
    isBrowserWakeLockSupported() ? 'inactive' : 'unsupported',
  )
  const [error, setError] = useState('')
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  const request = useCallback(async () => {
    if (!isBrowserWakeLockSupported()) {
      setStatus('unsupported')
      setError('Screen Wake Lock is not supported by this browser.')
      return
    }
    try {
      await acquireBrowserWakeLock()
      setStatus('active')
      setError('')
    } catch (reason) {
      setStatus('error')
      setError(reason instanceof Error ? reason.message : 'Could not keep the screen awake.')
    }
  }, [])

  const release = useCallback(async () => {
    try {
      await releaseBrowserWakeLock()
      setStatus(isBrowserWakeLockSupported() ? 'inactive' : 'unsupported')
      setError('')
    } catch (reason) {
      setStatus('error')
      setError(reason instanceof Error ? reason.message : 'Could not release Screen Wake Lock.')
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      void release()
      return
    }
    void request()

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && enabledRef.current && !browserWakeLockIsActive()) {
        void request()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pageshow', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pageshow', handleVisibility)
    }
  }, [enabled, release, request])

  return { status, error, isSupported: isBrowserWakeLockSupported(), isActive: status === 'active', request, release }
}

export const BrowserWakeLockContext = createContext<ReturnType<typeof useBrowserWakeLock> | null>(null)

export function useBrowserWakeLockContext() {
  const context = useContext(BrowserWakeLockContext)
  if (!context) throw new Error('Screen Wake Lock status must be read inside BrowserWakeLockContext.')
  return context
}
