import { Suspense, lazy, useEffect, useRef } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { invoke } from '@tauri-apps/api/core'
import { useAppStore } from './store/useAppStore'
import { setKeepAwake } from './services/companion'
import { BrowserWakeLockContext, useBrowserWakeLock } from './hooks/useBrowserWakeLock'
import { DevSpacePage } from './pages/DevSpacePage'

const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })))

/**
 * Drives automatic scene rotation. Instead of polling every second it schedules a single
 * timeout for the current deadline, and re-checks when the tab becomes visible again
 * (browsers throttle timers in background tabs).
 */
function useSceneScheduler() {
  const autoMode = useAppStore((state) => state.devspaceAutoMode)
  const paused = useAppStore((state) => state.devspacePaused)
  const deadline = useAppStore((state) => state.devspaceDeadline)
  const initializeDevspace = useAppStore((state) => state.initializeDevspace)
  const advanceDevspaceScene = useAppStore((state) => state.advanceDevspaceScene)

  useEffect(() => {
    if (autoMode && !paused && !deadline) initializeDevspace()
  }, [autoMode, deadline, paused, initializeDevspace])

  useEffect(() => {
    if (!autoMode || paused || !deadline) return
    const advance = () => advanceDevspaceScene(Date.now())
    const timeout = window.setTimeout(advance, Math.max(0, deadline - Date.now()) + 50)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') advance()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pageshow', handleVisibility)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pageshow', handleVisibility)
    }
  }, [advanceDevspaceScene, autoMode, deadline, paused])
}

/**
 * Optional Windows desktop companion. When the user enables it in Settings and a local
 * companion token is available, a display power request is held while DEVSPACE is open.
 */
function useCompanionKeepAwake() {
  const enabled = useAppStore((state) => state.settings.keepAwakeOnFocus)
  const token = useAppStore((state) => state.settings.companionToken)
  const preventSystemSleep = useAppStore((state) => state.settings.preventSystemSleep)
  const setIntegrationMessage = useAppStore((state) => state.setIntegrationMessage)
  const activeToken = useRef('')

  useEffect(() => {
    if (!('__TAURI_INTERNALS__' in window)) return
    void invoke<string>('get_companion_token').then((companionToken) => {
      useAppStore.getState().updateSettings({ companionToken })
    }).catch(() => {
      setIntegrationMessage('Could not read the desktop companion token. Restart the companion and try again.')
    })
    void invoke<string | null>('get_companion_startup_error').then((error) => {
      if (error) setIntegrationMessage(error)
    }).catch(() => {
      setIntegrationMessage('Could not read the Windows companion service status.')
    })
  }, [setIntegrationMessage])

  useEffect(() => {
    let active = true
    const shouldKeepAwake = enabled && token.trim().length > 0
    if (shouldKeepAwake) {
      activeToken.current = token
      void setKeepAwake(true, token, preventSystemSleep).then(() => {
        if (active) setIntegrationMessage('Windows Keep Awake is active while DEVSPACE is open.')
      }).catch((error: unknown) => {
        activeToken.current = ''
        if (active) setIntegrationMessage(error instanceof Error ? error.message : 'Windows Keep Awake could not be enabled.')
      })
    } else if (activeToken.current) {
      const previous = activeToken.current
      activeToken.current = ''
      void setKeepAwake(false, previous, false).then(() => {
        if (active) setIntegrationMessage('Windows Keep Awake was released.')
      }).catch((error: unknown) => {
        if (active) setIntegrationMessage(error instanceof Error ? error.message : 'Windows Keep Awake could not be released.')
      })
    }
    return () => { active = false }
  }, [enabled, preventSystemSleep, setIntegrationMessage, token])
}

export default function App() {
  const browserWakeLock = useBrowserWakeLock()
  useSceneScheduler()
  useCompanionKeepAwake()

  return (
    <BrowserWakeLockContext.Provider value={browserWakeLock}>
      <Routes>
        <Route path="/" element={<DevSpacePage />} />
        <Route path="/settings" element={<Suspense fallback={<div className="devspace-boot"><span className="devspace-spinner" /> Opening settings…</div>}><SettingsPage /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserWakeLockContext.Provider>
  )
}
