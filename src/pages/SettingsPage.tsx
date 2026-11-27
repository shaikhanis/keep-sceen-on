import { useEffect, useState, type ReactNode } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { ArrowLeft, Check, Code2, Copy, Download, Monitor, RotateCcw, Shield, Sparkles, Timer, Trash2, Zap } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'
import { useBrowserWakeLockContext } from '../hooks/useBrowserWakeLock'
import { getCompanionStatus, setCompanionAutoStart, setKeepAwake } from '../services/companion'

const sections = [
  { id: 'wake-lock', label: 'Screen Wake Lock', icon: Zap },
  { id: 'scenes', label: 'Scene engine', icon: Timer },
  { id: 'motion', label: 'Motion', icon: Sparkles },
  { id: 'keep-awake', label: 'Windows companion', icon: Monitor },
  { id: 'data', label: 'Local data', icon: Download },
] as const

export function SettingsPage() {
  const navigate = useNavigate()
  const settings = useAppStore((state) => state.settings)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const clearData = useAppStore((state) => state.clearData)
  const resetDevspaceFiles = useAppStore((state) => state.resetDevspaceFiles)
  const editedFiles = useAppStore((state) => Object.keys(state.devspaceFileContents).length)
  const integrationMessage = useAppStore((state) => state.integrationMessage)
  const autoMode = useAppStore((state) => state.devspaceAutoMode)
  const randomize = useAppStore((state) => state.devspaceRandomizeDuration)
  const durationSeconds = useAppStore((state) => state.devspaceDurationSeconds)
  const setAutoMode = useAppStore((state) => state.setDevspaceAutoMode)
  const setRandomize = useAppStore((state) => state.setDevspaceRandomizeDuration)
  const setDuration = useAppStore((state) => state.setDevspaceDurationSeconds)
  const wakeLock = useBrowserWakeLockContext()
  const [message, setMessage] = useState('')
  const [companionConnected, setCompanionConnected] = useState(false)
  const isDesktop = '__TAURI_INTERNALS__' in window

  useEffect(() => {
    let active = true
    void getCompanionStatus().then((status) => {
      if (!active) return
      setCompanionConnected(true)
      updateSettings({ autoStartCompanion: status.autoStartEnabled })
    }).catch(() => {
      if (active) setCompanionConnected(false)
    })
    return () => { active = false }
  }, [updateSettings])

  useEffect(() => {
    if (!isDesktop || settings.companionToken) return
    let active = true
    void invoke<string>('get_companion_token').then((token) => {
      if (active) updateSettings({ companionToken: token })
    }).catch(() => {
      if (active) setMessage('Could not read the desktop companion token. Restart the companion and try again.')
    })
    return () => { active = false }
  }, [isDesktop, settings.companionToken, updateSettings])

  // Client-side navigation does not scroll to a hash, so do it once on mount.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }, [])

  useEffect(() => {
    if (!message) return
    const timeout = window.setTimeout(() => setMessage(''), 5000)
    return () => window.clearTimeout(timeout)
  }, [message])

  const exportJson = () => {
    const state = useAppStore.getState()
    // The companion token is a local secret and is never exported.
    const data = {
      exportedAt: new Date().toISOString(),
      settings: { ...state.settings, companionToken: undefined },
      devspace: {
        scene: state.devspaceScene,
        autoMode: state.devspaceAutoMode,
        randomizeDuration: state.devspaceRandomizeDuration,
        durationSeconds: state.devspaceDurationSeconds,
        editedFiles: state.devspaceFileContents,
      },
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'devspace-settings.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('Settings export downloaded.')
  }

  const handleClear = async () => {
    if (!window.confirm('Restore default preferences and discard all edited sample files? This cannot be undone.')) return
    let powerReleaseError = ''
    if (settings.companionToken) {
      try {
        await setKeepAwake(false, settings.companionToken, false)
      } catch (error) {
        powerReleaseError = error instanceof Error ? error.message : 'The companion could not be reached to release Keep Awake.'
      }
    }
    clearData()
    setMessage(powerReleaseError ? `Local data cleared. ${powerReleaseError}` : 'Local data cleared and defaults restored.')
  }

  const handleAutoStart = async (enabled: boolean) => {
    try {
      await setCompanionAutoStart(enabled, settings.companionToken)
      updateSettings({ autoStartCompanion: enabled })
      setMessage(`Companion launch at sign-in ${enabled ? 'enabled' : 'disabled'}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update the companion startup preference.')
    }
  }

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(settings.companionToken)
      setMessage('Companion access token copied to the clipboard.')
    } catch {
      setMessage('Could not copy the token. Select and copy it manually.')
    }
  }

  const wakeStatus = !wakeLock.isSupported ? 'Not supported in this browser'
    : wakeLock.status === 'active' ? 'Active: the display stays on while this tab is visible'
      : wakeLock.status === 'error' ? wakeLock.error || 'The browser refused the request'
        : settings.browserWakeLockEnabled ? 'Waiting for the tab to become visible' : 'Off'

  return (
    <main className="devspace-app dev-settings" aria-label="DEVSPACE settings">
      <header className="devspace-titlebar">
        <div className="dev-title-brand"><div className="dev-logo"><Code2 size={16} /></div><strong>DEVSPACE</strong><span className="dev-title-divider" /><span className="dev-project-label">Settings</span></div>
        <div className="dev-title-actions"><button className="dev-settings-back" onClick={() => navigate('/')}><ArrowLeft size={14} /> Back to workspace</button></div>
      </header>

      <div className="dev-settings-body">
        <nav className="dev-settings-nav" aria-label="Settings sections">
          <div className="dev-sidebar-heading"><span>SETTINGS</span></div>
          {sections.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`}><Icon size={14} /> {label}</a>)}
        </nav>

        <div className="dev-settings-content">
          <h1>Settings</h1>
          <p className="dev-settings-lede">Preferences are stored only in this browser. Nothing is uploaded.</p>
          {message && <div className="dev-settings-message" role="status"><Check size={14} /> {message}</div>}

          <Section id="wake-lock" title="Screen Wake Lock" description="Uses the browser Screen Wake Lock API to keep the display on while DEVSPACE is the visible tab.">
            <Row title="Keep the screen awake" detail={wakeStatus}>
              <Toggle checked={settings.browserWakeLockEnabled} disabled={!wakeLock.isSupported} onChange={(checked) => updateSettings({ browserWakeLockEnabled: checked })} label="Keep the screen awake" />
            </Row>
            <p className="dev-settings-note"><Shield size={13} /> Browsers release the lock when the tab is hidden or minimised, and DEVSPACE requests it again when the tab is visible. It does not change operating-system power settings.</p>
          </Section>

          <Section id="scenes" title="Scene engine" description="Six workspace scenes rotate automatically. You can also step through them manually.">
            <Row title="Automatic scene switching" detail={autoMode ? 'Scenes advance on their own.' : 'Manual mode: use Previous and Next.'}>
              <Toggle checked={autoMode} onChange={(checked) => setAutoMode(checked)} label="Automatic scene switching" />
            </Row>
            <Row title="Randomise interval" detail="Pick a new interval between 90 and 120 seconds for each scene.">
              <Toggle checked={randomize} onChange={(checked) => setRandomize(checked)} label="Randomise interval" />
            </Row>
            <Row title="Fixed interval" detail={randomize ? 'Turn off randomise to use a fixed interval.' : `Each scene stays for ${durationSeconds} seconds.`}>
              <div className="dev-settings-range"><input type="range" min="90" max="120" step="5" value={durationSeconds} onChange={(event) => { setRandomize(false); setDuration(Number(event.target.value)) }} aria-label="Fixed scene interval in seconds" /><span>{durationSeconds}s</span></div>
            </Row>
          </Section>

          <Section id="motion" title="Motion" description="Transitions are short and subtle. The system reduced-motion preference is always respected.">
            <Row title="Workspace animations" detail="Tab, panel, sidebar, preview and scene transitions, plus the terminal replay.">
              <Toggle checked={settings.workspaceAnimationsEnabled} onChange={(checked) => updateSettings({ workspaceAnimationsEnabled: checked })} label="Workspace animations" />
            </Row>
          </Section>

          <Section id="keep-awake" title="Windows companion" description="Optional. The FocusFlow desktop companion holds a Windows display power request even when the browser tab is in the background.">
            {integrationMessage && <p className="dev-settings-note" role="status"><Shield size={13} /> {integrationMessage}</p>}
            <Row title="Keep Windows awake while DEVSPACE is open" detail={companionConnected ? 'Companion detected on this PC.' : 'Companion not detected. Install and start it to use this.'}>
              <Toggle checked={settings.keepAwakeOnFocus} onChange={(checked) => updateSettings({ keepAwakeOnFocus: checked })} label="Keep Windows awake while DEVSPACE is open" />
            </Row>
            <Row title="Also prevent system sleep" detail="Display and system power requests are separate. Use only if needed.">
              <Toggle checked={settings.preventSystemSleep} onChange={(checked) => updateSettings({ preventSystemSleep: checked })} label="Also prevent system sleep" />
            </Row>
            <Row title="Launch companion at sign-in" detail={companionConnected ? 'Starts the companion for your Windows account.' : 'Connect the companion to change this.'}>
              <Toggle checked={settings.autoStartCompanion} disabled={!companionConnected || !settings.companionToken.trim()} onChange={(checked) => void handleAutoStart(checked)} label="Launch companion at sign-in" />
            </Row>
            <Row title="Companion access token" detail={isDesktop ? 'Provided by the desktop app. Copy it to connect a browser.' : 'Paste the local token shown by the companion. Kept only in this browser.'}>
              <div className="dev-settings-token">
                <input type="password" autoComplete="off" readOnly={isDesktop} placeholder="Paste local access token" value={settings.companionToken} onChange={(event) => updateSettings({ companionToken: event.target.value.trim() })} aria-label="Windows companion access token" />
                {isDesktop && settings.companionToken && <button onClick={() => void copyToken()} aria-label="Copy companion token" title="Copy token"><Copy size={13} /></button>}
              </div>
            </Row>
            <p className="dev-settings-note"><Shield size={13} /> Requests go only to 127.0.0.1 and must include your companion token.</p>
          </Section>

          <Section id="data" title="Local data" description="Workspace preferences and edited sample files are saved in this browser's local storage.">
            <Row title="Reset edited sample files" detail={editedFiles ? `${editedFiles} edited file${editedFiles === 1 ? '' : 's'} saved.` : 'No sample files have been edited.'}>
              <button className="dev-settings-button" disabled={!editedFiles} onClick={() => { resetDevspaceFiles(); setMessage('Sample files restored to their original contents.') }}><RotateCcw size={13} /> Reset files</button>
            </Row>
            <Row title="Export settings" detail="Download your preferences as JSON. The companion token is never included.">
              <button className="dev-settings-button" onClick={exportJson}><Download size={13} /> Export JSON</button>
            </Row>
            <Row title="Clear all local data" detail="Restore defaults and discard edited sample files.">
              <button className="dev-settings-button danger" onClick={() => void handleClear()}><Trash2 size={13} /> Clear data</button>
            </Row>
          </Section>
        </div>
      </div>
    </main>
  )
}

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section className="dev-settings-section" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      <p>{description}</p>
      <div className="dev-settings-rows">{children}</div>
    </section>
  )
}

function Row({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <div className="dev-settings-row">
      <div><strong>{title}</strong><span>{detail}</span></div>
      <div className="dev-settings-control">{children}</div>
    </div>
  )
}

function Toggle({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean }) {
  return <button role="switch" aria-checked={checked} aria-label={label} className={`dev-toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)} disabled={disabled}><span /></button>
}
