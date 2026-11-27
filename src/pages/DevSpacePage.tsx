import { Suspense, lazy, memo, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity, AlertCircle, ArrowDown, ArrowLeft, ArrowRight, Braces, Bug, Check, ChevronDown,
  ChevronRight, Circle, Code2, FileJson, FileText, Folder, FolderOpen,
  GitBranch, GitCommitHorizontal, GitPullRequest, Grip, LayoutPanelLeft, Monitor, MoreHorizontal,
  PanelBottomClose, PanelBottomOpen, Play, Plus, Radio, RefreshCw, Search, Settings, Shield,
  Terminal as TerminalIcon, X, Zap,
} from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'
import { devspaceScenes, getDevspaceScene, getSceneTerminalLines, resolveSampleCommand, type DevspaceFile } from '../devspace/scenes'
import { debugSnapshot, devspaceSceneLayouts, type DevspaceChangeStatus, type DevspaceSidebarView } from '../devspace/sceneLayouts'
import { useBrowserWakeLockContext } from '../hooks/useBrowserWakeLock'
import type { DevspacePanelTab, DevspaceSceneId, DevspaceTerminalLine } from '../types'

const DevSpaceCodeEditor = lazy(() => import('../components/devspace/DevSpaceCodeEditor'))

type ActivityView = DevspaceSidebarView

interface FileNode {
  name: string
  path: string
  children: FileNode[]
  file?: DevspaceFile
}

function makeFileTree(files: DevspaceFile[]): FileNode[] {
  const root: FileNode[] = []
  for (const file of files) {
    let nodes = root
    const parts = file.path.split('/')
    parts.forEach((name, index) => {
      const path = parts.slice(0, index + 1).join('/')
      let node = nodes.find((entry) => entry.name === name)
      if (!node) {
        node = { name, path, children: [] }
        nodes.push(node)
      }
      if (index === parts.length - 1) node.file = file
      nodes = node.children
    })
  }
  return root
}

function fileIcon(path: string) {
  if (path.endsWith('.json')) return <FileJson size={14} className="dev-file-json" />
  if (/\.(tsx?|jsx?)$/.test(path)) return <Braces size={14} className="dev-file-code" />
  if (path.endsWith('.html')) return <Code2 size={14} className="dev-file-html" />
  if (path.endsWith('.css')) return <Code2 size={14} className="dev-file-css" />
  return <FileText size={14} className="dev-file-text" />
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

function fileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

function formatLanguage(language: string): string {
  const labels: Record<string, string> = {
    javascript: 'JavaScript',
    typescript: 'TypeScript React',
    html: 'HTML',
    css: 'CSS',
    json: 'JSON',
    yaml: 'YAML',
    markdown: 'Markdown',
  }
  return labels[language] ?? language
}

function ScenePreview({ sceneId }: { sceneId: DevspaceSceneId }) {
  const [selected, setSelected] = useState(0)
  const [done, setDone] = useState<string[]>(['design'])
  const [extraTasks, setExtraTasks] = useState<Array<{ id: string; title: string; time: string }>>([])
  const [query, setQuery] = useState('')
  const [selectedMessage, setSelectedMessage] = useState(0)
  const [runCount, setRunCount] = useState(0)
  const [staged, setStaged] = useState<string[]>([])
  useEffect(() => {
    setSelected(0)
    setDone(['design'])
    setExtraTasks([])
    setSelectedMessage(0)
    setQuery('')
    setRunCount(0)
    setStaged([])
  }, [sceneId])

  if (sceneId === 'react') {
    const todayItems = [
      { id: 'design', title: 'Review component API', time: '10:30' },
      { id: 'tests', title: 'Add keyboard navigation tests', time: '11:00' },
      { id: 'docs', title: 'Update the usage guide', time: '11:45' },
    ]
    const upcomingItems = [
      { id: 'release', title: 'Prepare the release notes', time: 'Tomorrow' },
      { id: 'review', title: 'Review the next milestone', time: 'Wednesday' },
    ]
    const items = [...todayItems, ...extraTasks]
    const visibleItems = selected === 0 ? items : selected === 1 ? upcomingItems : items.filter((item) => done.includes(item.id))
    return (
      <div className="preview-focus">
        <div className="preview-greeting"><span>MONDAY, APRIL 20</span><strong>Good morning, Alex.</strong><small>One clear next step is enough.</small></div>
        <div className="preview-filter-row">{['Today', 'Upcoming', 'Completed'].map((view, index) => <button key={view} className={selected === index ? 'preview-filter active' : 'preview-filter'} onClick={() => setSelected(index)}>{view}</button>)}</div>
        <div className="preview-task-list">{visibleItems.map((item) => <button className={`preview-task ${done.includes(item.id) ? 'is-done' : ''}`} key={item.id} onClick={() => setDone((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}><span className="preview-checkbox">{done.includes(item.id) && <Check size={11} />}</span><span>{item.title}<small>{item.time} · Product</small></span></button>)}{visibleItems.length === 0 && <p className="preview-empty">Nothing here yet. Enjoy the breathing room.</p>}</div>
        <div className="preview-footer"><span><span className="preview-green-dot" /> {visibleItems.length} {selected === 1 ? 'upcoming' : selected === 2 ? 'completed' : 'today'} {visibleItems.length === 1 ? 'task' : 'tasks'}</span><button aria-label="Add a sample task" onClick={() => setExtraTasks((current) => [...current, { id: `extra-${current.length + 1}`, title: `A small next step ${current.length + 1}`, time: 'Later today' }])}><Plus size={14} /></button></div>
      </div>
    )
  }

  if (sceneId === 'javascript') {
    const stages = ['Queued', 'Processing', 'Complete']
    return (
      <div className="preview-job-monitor">
        <div className="preview-app-heading"><div><span className="preview-overline">PIPELINE OVERVIEW</span><h3>Job monitor</h3></div><button className="preview-run-button" onClick={() => setRunCount((count) => count + 1)}><Play size={12} fill="currentColor" /> Run pipeline</button></div>
        <div className="preview-stat-row"><div><small>Throughput</small><strong>{runCount ? 1_248 + runCount * 12 : '1,248'}<em> jobs/hr</em></strong></div><div><small>Success rate</small><strong>99.8<em>%</em></strong></div></div>
        <div className="preview-stage-list">{stages.map((stage, index) => <div key={stage}><span className={`preview-stage-icon stage-${index}`}><Check size={12} /></span><span>{stage}<small>{index === 0 ? '3 jobs waiting' : index === 1 ? '4 workers active' : 'Last run 2 min ago'}</small></span><b>{index === 2 ? 'Healthy' : index === 1 ? 'Running' : 'Ready'}</b></div>)}</div>
        <div className="preview-chart" aria-label="Sample pipeline activity chart">{[28, 48, 36, 68, 51, 82, 56, 70, 47, 91, 62, 76, 52, 86].map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}</div>
      </div>
    )
  }

  if (sceneId === 'html-css') {
    const messages = [
      { sender: 'Studio North', subject: 'A few quiet ideas for spring', time: '9:41' },
      { sender: 'Mina Patel', subject: 'The sketches are ready', time: '8:55' },
      { sender: 'Field Notes', subject: 'Your Friday reading list', time: 'Yesterday' },
      { sender: 'Oliver James', subject: 'Re: a place to begin', time: 'Yesterday' },
    ]
    const filtered = messages.filter((message) => `${message.sender} ${message.subject}`.toLowerCase().includes(query.toLowerCase()))
    return (
      <div className="preview-inbox">
        <aside><div className="preview-brand">fieldnotes<span>.</span></div>{['Inbox', 'Starred', 'Drafts', 'Archive'].map((folder, index) => <button key={folder} className={selected === index ? 'selected' : ''} onClick={() => setSelected(index)}><span className="preview-folder-dot" />{folder}<small>{index === 0 ? '4' : ''}</small></button>)}<div className="preview-inbox-compose">+ Compose</div></aside>
        <section><div className="preview-inbox-heading"><div><span>MONDAY, APRIL 20</span><h3>Good morning.</h3></div><label><Search size={13} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" aria-label="Search messages" /></label></div>{filtered.map((message, index) => <button className={`preview-message ${selectedMessage === index ? 'unread' : ''}`} key={message.sender} onClick={() => setSelectedMessage(index)}><span className="preview-sender">{message.sender}</span><span>{message.subject}</span><small>{message.time}</small></button>)}{filtered.length === 0 && <p className="preview-empty">No messages match that search.</p>}</section>
      </div>
    )
  }

  if (sceneId === 'api') {
    const endpoints = [
      { method: 'GET', path: '/api/notes', code: '200', response: '{\n  "data": [\n    { "id": "nt_82", "title": "Field notes" },\n    { "id": "nt_79", "title": "Ideas for later" }\n  ]\n}' },
      { method: 'POST', path: '/api/notes', code: '201', response: '{\n  "data": {\n    "id": "nt_83",\n    "title": "A new note",\n    "createdAt": "2026-04-20T10:42:00Z"\n  }\n}' },
      { method: 'GET', path: '/health', code: '200', response: '{ "status": "ok", "service": "notes-api" }' },
    ]
    const endpoint = endpoints[selected % endpoints.length]
    return <div className="preview-api"><div className="preview-api-title"><span className="preview-overline">API EXPLORER</span><h3>Notes service</h3></div><div className="preview-endpoints">{endpoints.map((item, index) => <button key={item.path + item.method} className={selected === index ? 'active' : ''} onClick={() => setSelected(index)}><b className={item.method === 'POST' ? 'method-post' : 'method-get'}>{item.method}</b><span>{item.path}</span><ChevronRight size={13} /></button>)}</div><div className="preview-response-top"><span><i className="preview-green-dot" /> Response</span><b>{endpoint.code} OK</b><small>18 ms</small></div><pre>{endpoint.response}</pre><div className="preview-api-foot"><Shield size={12} /> Request preview is local and uses sample data</div></div>
  }

  if (sceneId === 'git') {
    const changes = ['src/components/EditorLayout.tsx', 'src/styles/workbench.css', 'src/components/PreviewPane.tsx']
    return <div className="preview-git"><div className="preview-app-heading"><div><span className="preview-overline">SOURCE CONTROL</span><h3>Change review</h3></div><button className="preview-run-button" onClick={() => setStaged(changes)}><GitCommitHorizontal size={13} /> Stage all</button></div><div className="preview-branch-card"><GitBranch size={15} /><span>feature/editor-layout<small>2 commits ahead of main</small></span><GitPullRequest size={15} /></div><div className="preview-change-list">{changes.map((path, index) => <button key={path} onClick={() => setStaged((current) => current.includes(path) ? current.filter((file) => file !== path) : [...current, path])}><span className={`preview-change-status status-${index}`}>{index === 2 ? '?' : 'M'}</span><span>{path}<small>{index === 0 ? '+38  −16' : index === 1 ? '+22  −9' : 'new file'}</small></span><span className={`preview-stage-check ${staged.includes(path) ? 'staged' : ''}`}>{staged.includes(path) && <Check size={11} />}</span></button>)}</div><div className="preview-git-foot">{staged.length} of {changes.length} changes staged · {staged.length ? 'Ready to commit' : 'Select changes to stage'}</div></div>
  }

  return <div className="preview-debug"><div className="preview-debug-heading"><span className="preview-overline">SESSION INSPECTOR</span><h3>Session detail</h3></div><div className="preview-debug-id"><span>session-b</span><b><span className="preview-green-dot" /> ACTIVE</b></div><div className="preview-debug-timeline"><div><span className="debug-step done"><Check size={11} /></span><span>Route parameter changed<small>session-a → session-b</small></span><time>10:42:08</time></div><div><span className="debug-step"><Radio size={11} /></span><span>Request completed<small>GET /api/sessions/session-b · 200</small></span><time>10:42:09</time></div><div><span className="debug-step muted"><Circle size={8} /></span><span>State updated<small>Stale response discarded</small></span><time>10:42:09</time></div></div><div className="preview-debug-response"><span>RESPONSE DATA</span><pre>{`{\n  \"id\": \"session-b\",\n  \"status\": \"active\",\n  \"updatedAt\": \"2026-04-20T10:42:09Z\"\n}`}</pre></div><button className="preview-debug-retry" onClick={() => setRunCount((count) => count + 1)}><RefreshCw size={12} /> {runCount ? `Replayed ${runCount} ${runCount === 1 ? 'request' : 'requests'}` : 'Replay sample request'}</button></div>
}

const ScenePreviewPanel = memo(ScenePreview)

function DevSpaceTerminal({ sceneId, lines, onLinesChange }: {
  sceneId: DevspaceSceneId
  lines: DevspaceTerminalLine[]
  onLinesChange: (lines: DevspaceTerminalLine[]) => void
}) {
  const [command, setCommand] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const scene = getDevspaceScene(sceneId)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [lines])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const submitted = command.trim()
    if (!submitted) return
    const output = resolveSampleCommand(scene, submitted)
    const nextLines: DevspaceTerminalLine[] = [
      ...lines,
      { id: `cmd-${Date.now()}`, kind: 'command', text: `$ ${submitted}` },
      ...output.map((text, index) => ({
        id: `output-${Date.now()}-${index}`,
        kind: text.startsWith('No sample output') ? 'muted' as const : text.startsWith('✓') || text.startsWith('✔') ? 'success' as const : 'output' as const,
        text,
      })),
    ]
    onLinesChange(submitted === 'clear' ? [] : nextLines.slice(-160))
    setCommand('')
  }

  return (
    <div className="dev-terminal-content">
      <div className="terminal-stream" ref={scrollRef} role="log" aria-label="Sample terminal output" aria-live="polite">
        {lines.map((line) => <div key={line.id} className={`terminal-line terminal-${line.kind}`}><span>{line.text}</span></div>)}
      </div>
      <form className="terminal-prompt" onSubmit={submit}>
        <span className="terminal-prompt-symbol">›</span>
        <input aria-label="Enter a sample command" value={command} onChange={(event) => setCommand(event.target.value)} placeholder="Try `help` to see sample commands (no commands are executed)" autoComplete="off" spellCheck={false} />
        <button type="submit" disabled={!command.trim()} aria-label="Show sample command output"><ArrowRight size={14} /></button>
      </form>
    </div>
  )
}

/** Owns the once-per-second tick so the rest of the workspace does not re-render. */
const SceneCountdown = memo(function SceneCountdown() {
  const autoMode = useAppStore((state) => state.devspaceAutoMode)
  const paused = useAppStore((state) => state.devspacePaused)
  const durationSeconds = useAppStore((state) => state.devspaceDurationSeconds)
  const deadline = useAppStore((state) => state.devspaceDeadline)
  const pausedRemaining = useAppStore((state) => state.devspacePausedRemainingMs)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!autoMode || paused) return
    let interval: number | undefined
    const start = () => {
      window.clearInterval(interval)
      setNow(Date.now())
      interval = window.setInterval(() => setNow(Date.now()), 1000)
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') start()
      else window.clearInterval(interval)
    }
    start()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [autoMode, paused])

  if (!autoMode) return <span className="dev-scene-timer" title="Automatic scene switching is off"><Activity size={12} /> Manual</span>
  const remaining = paused ? pausedRemaining ?? durationSeconds * 1000 : Math.max(0, (deadline ?? now) - now)
  return <span className={`dev-scene-timer ${paused ? 'is-paused' : ''}`} title="Time until the next scene"><Activity size={12} /> {paused ? `Paused · ${formatRemaining(remaining)}` : `Next scene ${formatRemaining(remaining)}`}</span>
})

const changeStatusLabel: Record<DevspaceChangeStatus, string> = { M: 'Modified', A: 'Added', U: 'Untracked', D: 'Deleted' }

function WakeLockIndicator() {
  const enabled = useAppStore((state) => state.settings.browserWakeLockEnabled)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const { status, error, isSupported } = useBrowserWakeLockContext()
  const active = status === 'active'
  const label = !isSupported ? 'Screen Wake Lock unavailable' : active ? 'Tab awake' : enabled && status === 'error' ? 'Wake Lock failed' : enabled ? 'Starting Wake Lock…' : 'Keep tab awake'
  return (
    <button
      className={`dev-wake-button ${enabled && active ? 'is-active' : ''}`}
      onClick={() => updateSettings({ browserWakeLockEnabled: !enabled })}
      disabled={!isSupported}
      title={!isSupported ? 'Screen Wake Lock is not supported in this browser' : error ? `${error} Turn the preference off, then on to retry.` : active ? 'Browser Screen Wake Lock is active for this tab — click to release. This does not change Windows power settings.' : 'Browser Screen Wake Lock keeps this display awake only while the tab is visible; it does not change Windows power settings.'}
      aria-pressed={active}
    >
      <Zap size={13} /> <span>{label}</span>
    </button>
  )
}

export function DevSpacePage() {
  const navigate = useNavigate()
  const sceneId = useAppStore((state) => state.devspaceScene)
  const autoMode = useAppStore((state) => state.devspaceAutoMode)
  const paused = useAppStore((state) => state.devspacePaused)
  const randomize = useAppStore((state) => state.devspaceRandomizeDuration)
  const durationSeconds = useAppStore((state) => state.devspaceDurationSeconds)
  const activeFiles = useAppStore((state) => state.devspaceActiveFiles)
  const fileContents = useAppStore((state) => state.devspaceFileContents)
  const selectScene = useAppStore((state) => state.selectDevspaceScene)
  const previousScene = useAppStore((state) => state.previousDevspaceScene)
  const setAutoMode = useAppStore((state) => state.setDevspaceAutoMode)
  const pauseScene = useAppStore((state) => state.pauseDevspace)
  const resumeScene = useAppStore((state) => state.resumeDevspace)
  const setRandomize = useAppStore((state) => state.setDevspaceRandomizeDuration)
  const setDuration = useAppStore((state) => state.setDevspaceDurationSeconds)
  const setActiveFile = useAppStore((state) => state.setDevspaceActiveFile)
  const animationsEnabled = useAppStore((state) => state.settings.workspaceAnimationsEnabled)
  const scene = useMemo(() => getDevspaceScene(sceneId), [sceneId])
  const layout = devspaceSceneLayouts[sceneId]
  const [activityView, setActivityView] = useState<ActivityView>(layout.sidebar)
  const [sidebarVisible, setSidebarVisible] = useState(true)
  const [panelTab, setPanelTab] = useState<DevspacePanelTab>(scene.defaultPanel)
  const [panelVisible, setPanelVisible] = useState(true)
  const [openTabs, setOpenTabs] = useState<string[]>([])
  const [sceneToast, setSceneToast] = useState<DevspaceSceneId | null>(null)
  const firstScene = useRef(true)
  const [terminalLines, setTerminalLines] = useState<DevspaceTerminalLine[]>(() => getSceneTerminalLines(scene))
  const [searchQuery, setSearchQuery] = useState('')
  const [commitMessage, setCommitMessage] = useState('')
  const [previewVisible, setPreviewVisible] = useState(layout.preview)
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(['src', 'src/components', 'src/routes', 'src/services', 'test', 'scripts', 'styles']))
  const [previewReload, setPreviewReload] = useState(0)
  const osReducedMotion = useReducedMotion()
  const reducedMotion = Boolean(osReducedMotion) || !animationsEnabled
  const files = scene.files
  const activeFilePath = activeFiles[sceneId] && files.some((file) => file.path === activeFiles[sceneId])
    ? activeFiles[sceneId]!
    : files[0].path
  const activeFile = files.find((file) => file.path === activeFilePath) ?? files[0]
  const tree = useMemo(() => makeFileTree(files), [files])

  // Deep link: /?scene=git opens a specific scene (the param is validated against known ids).
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('scene')
    if (requested && devspaceScenes.some((entry) => entry.id === requested)) selectScene(requested as DevspaceSceneId)
  }, [selectScene])

  // Apply the scene's own workbench configuration whenever the scene changes.
  useEffect(() => {
    const sceneLayout = devspaceSceneLayouts[sceneId]
    const available = sceneLayout.openFiles.filter((path) => scene.files.some((file) => file.path === path))
    const tabs = available.length ? available : [scene.files[0].path]
    setOpenTabs(tabs)
    setActiveFile(sceneId, tabs[0])
    setActivityView(sceneLayout.sidebar)
    setPreviewVisible(sceneLayout.preview)
    setPanelTab(scene.defaultPanel)
    setPanelVisible(true)
    setExpandedFolders(new Set(scene.files.flatMap((file) => file.path.split('/').slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join('/')))))
    setSearchQuery('')

    if (firstScene.current) firstScene.current = false
    else setSceneToast(sceneId)
  }, [scene, sceneId, setActiveFile])

  // Terminal visualization: replay the scene's seed output line by line.
  useEffect(() => {
    const seed = getSceneTerminalLines(scene)
    if (reducedMotion || seed.length === 0) {
      setTerminalLines(seed)
      return
    }
    setTerminalLines(seed.slice(0, 1))
    let index = 1
    const interval = window.setInterval(() => {
      const next = seed[index]
      index += 1
      if (next) setTerminalLines((current) => [...current, next])
      if (index >= seed.length) window.clearInterval(interval)
    }, 420)
    return () => window.clearInterval(interval)
  }, [scene, reducedMotion])

  useEffect(() => {
    if (!sceneToast) return
    const timeout = window.setTimeout(() => setSceneToast(null), 2600)
    return () => window.clearTimeout(timeout)
  }, [sceneToast])

  const changeScene = (index: number) => {
    if (index === sceneIndex - 1) previousScene()
    else selectScene(devspaceScenes[(index + devspaceScenes.length) % devspaceScenes.length].id)
  }
  const openFile = (file: DevspaceFile) => {
    setActiveFile(sceneId, file.path)
    setOpenTabs((tabs) => tabs.includes(file.path) ? tabs : [...tabs, file.path])
  }
  const closeTab = (path: string) => {
    if (openTabs.length <= 1) return
    const next = openTabs.filter((tab) => tab !== path)
    setOpenTabs(next)
    if (path === activeFilePath && next.length > 0) setActiveFile(sceneId, next[next.length - 1])
  }
  const userEdited = (file: DevspaceFile) => fileContents[`${sceneId}/${file.path}`] !== undefined && fileContents[`${sceneId}/${file.path}`] !== file.contents
  const filterFiles = (query: string) => files.filter((file) => `${file.path}\n${fileContents[`${sceneId}/${file.path}`] ?? file.contents}`.toLowerCase().includes(query.toLowerCase()))

  const renderFileNode = (node: FileNode, depth = 0): ReactNode => {
    if (node.file) {
      if (searchQuery && !filterFiles(searchQuery).some((file) => file.path === node.file?.path)) return null
      return <button key={node.path} className={`explorer-file ${activeFilePath === node.path ? 'selected' : ''}`} style={{ paddingLeft: `${12 + depth * 13}px` }} onClick={() => openFile(node.file!)} title={node.path}>
        {fileIcon(node.path)}<span>{node.name}</span>{userEdited(node.file) && <i className="explorer-dirty-dot" title="Modified" />}
      </button>
    }
    if (searchQuery && !node.children.some((child) => child.file ? filterFiles(searchQuery).some((file) => file.path === child.file?.path) : true)) return null
    const expanded = searchQuery.length > 0 || expandedFolders.has(node.path)
    return <div key={node.path}>
      <button className="explorer-folder" style={{ paddingLeft: `${9 + depth * 13}px` }} onClick={() => setExpandedFolders((current) => {
        const next = new Set(current)
        if (next.has(node.path)) next.delete(node.path)
        else next.add(node.path)
        return next
      })}>
        {expanded ? <FolderOpen size={14} /> : <Folder size={14} />}<span>{node.name}</span><ChevronRight className={expanded ? 'folder-chevron open' : 'folder-chevron'} size={12} />
      </button>
      {expanded && node.children.map((child) => renderFileNode(child, depth + 1))}
    </div>
  }

  const folderFiles = filterFiles(searchQuery)
  const sourceChanges = [
    ...layout.changes,
    ...files.filter(userEdited).filter((file) => !layout.changes.some((change) => change.path === file.path)).map((file) => ({ path: file.path, status: 'M' as const })),
  ]
  const recordCommit = () => {
    const message = commitMessage.trim()
    if (!message) return
    const stamp = Date.now()
    setTerminalLines((current) => [
      ...current,
      { id: `commit-${stamp}`, kind: 'command', text: `$ git commit -m "${message.slice(0, 60)}"  # sample` },
      { id: `commit-out-${stamp}`, kind: 'success', text: `✓ Sample commit recorded on ${scene.branch}. Nothing is written to disk.` },
    ])
    setCommitMessage('')
    setPanelVisible(true)
    setPanelTab('terminal')
  }
  const sceneIndex = devspaceScenes.findIndex((entry) => entry.id === sceneId)
  const workspaceContent = (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <main className={`devspace-app ${sceneId === 'debugging' ? 'is-debugging' : ''}`} aria-label="DEVSPACE developer workspace">
        <header className="devspace-titlebar">
          <div className="dev-title-brand"><div className="dev-logo"><Code2 size={16} /></div><strong>DEVSPACE</strong><span className="dev-title-divider" /><span className="dev-project-label">calm-workspace</span><span className="dev-project-caret"><ChevronDown size={12} /></span></div>
          <div className="dev-title-center"><motion.span key={sceneId} className="dev-title-current" initial={reducedMotion ? false : { opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.16 }}>{scene.shortLabel} <span>·</span> {scene.branch}</motion.span></div>
          <div className="dev-title-actions"><WakeLockIndicator /><button className="dev-title-icon" aria-label="Open settings" title="Settings" onClick={() => navigate('/settings')}><Settings size={15} /></button><div className="dev-window-dots"><span /><span /><span /></div></div>
        </header>

        <div className="dev-workbench">
          <nav className="dev-activity-bar" aria-label="Workspace views">
            {([
              ['explorer', LayoutPanelLeft, 'Explorer'],
              ['search', Search, 'Search files'],
              ['source', GitBranch, 'Source control'],
              ['debug', Bug, 'Run and debug'],
              ['extensions', Grip, 'Workspace tools'],
            ] as const).map(([view, Icon, label]) => <button key={view} className={`activity-button ${activityView === view && sidebarVisible ? 'active' : ''}`} onClick={() => {
              if (activityView === view && sidebarVisible) setSidebarVisible(false)
              else { setActivityView(view); setSidebarVisible(true) }
            }} aria-label={label} title={label}><Icon size={20} strokeWidth={1.6} />{view === 'source' && <i className="activity-count">{sourceChanges.length || ''}</i>}{view === 'debug' && sceneId === 'debugging' && <i className="activity-debug-dot" />}</button>)}
            <div className="activity-spacer" />
            <button className="activity-button" aria-label="Screen awake settings" onClick={() => navigate('/settings#wake-lock')} title="Screen awake settings"><Monitor size={19} strokeWidth={1.6} /></button>
            <button className="activity-button activity-bottom" aria-label="Settings" onClick={() => navigate('/settings')} title="Settings"><Settings size={19} strokeWidth={1.6} /></button>
          </nav>

          <AnimatePresence initial={false}>
            {sidebarVisible && <motion.aside className="dev-sidebar" key="sidebar" initial={reducedMotion ? false : { width: 0, opacity: 0 }} animate={{ width: 248, opacity: 1 }} exit={reducedMotion ? undefined : { width: 0, opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.18 }} aria-label={`${activityView} panel`}>
              <div className="dev-sidebar-heading"><span>{activityView === 'explorer' ? 'EXPLORER' : activityView === 'search' ? 'SEARCH' : activityView === 'source' ? 'SOURCE CONTROL' : activityView === 'debug' ? 'RUN AND DEBUG' : 'WORKSPACE TOOLS'}</span><button aria-label="Close sidebar" onClick={() => setSidebarVisible(false)}><PanelBottomClose size={14} /></button></div>
              {activityView === 'explorer' && <>
                <button className="dev-tree-root" onClick={() => setExpandedFolders((current) => current.has('root') ? new Set() : new Set(['root', 'src', 'src/components', 'src/routes', 'src/services', 'test', 'scripts', 'styles']))}><ChevronDown size={13} /><span>CALM-WORKSPACE</span><MoreHorizontalIcon /></button>
                <div className="dev-file-tree">{tree.map((node) => renderFileNode(node))}</div>
                <div className="dev-sidebar-bottom"><ChevronRight size={12} /><span>OUTLINE</span></div>
              </>}
              {activityView === 'search' && <div className="dev-search-panel"><input autoFocus aria-label="Search in workspace files" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search in files" /><span>{searchQuery ? `${folderFiles.length} file${folderFiles.length === 1 ? '' : 's'} match` : 'Search file names and contents'}</span>{searchQuery && folderFiles.map((file) => <button key={file.path} onClick={() => openFile(file)}><b>{fileName(file.path)}</b><small>{file.path}</small></button>)}</div>}
              {activityView === 'source' && <div className="dev-source-panel">
                <div className="source-branch"><GitBranch size={14} /> <span className="source-branch-name">{scene.branch}</span><span className="source-sync"><RefreshCw size={11} /> 0↓ 2↑</span></div>
                <label className="source-commit-box"><span className="sr-only">Commit message</span><textarea value={commitMessage} onChange={(event) => setCommitMessage(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); recordCommit() } }} placeholder={`Message (Ctrl+Enter to commit on "${scene.branch}")`} rows={2} /></label>
                <button className="source-commit" disabled={!commitMessage.trim()} onClick={recordCommit}><Check size={14} /> Commit</button>
                <div className="source-group-title"><ChevronDown size={13} /> CHANGES <span>{sourceChanges.length}</span></div>
                {sourceChanges.map((change) => { const file = files.find((entry) => entry.path === change.path); return <button key={change.path} disabled={!file} onClick={() => { if (file) openFile(file) }} title={`${change.path} · ${changeStatusLabel[change.status]}`}>{fileIcon(change.path)}<span>{fileName(change.path)}<small>{change.path.includes('/') ? change.path.slice(0, change.path.lastIndexOf('/')) : ''}</small></span><i className={`change-${change.status}`}>{change.status}</i></button> })}
                <div className="source-group-title"><ChevronDown size={13} /> RECENT COMMITS</div>
                <ul className="source-graph">{[`a72d108 ${scene.shortLabel.toLowerCase()}: refine ${fileName(layout.openFiles[0] ?? 'workspace')}`, '4c51f3b refactor: extract shared helpers', 'e3f09d2 chore: update workspace tokens'].map((commit) => <li key={commit}><span className="graph-dot" /><code>{commit.slice(0, 7)}</code><span>{commit.slice(8)}</span></li>)}</ul>
              </div>}
              {activityView === 'debug' && (sceneId === 'debugging' ? <div className="dev-debug-panel">
                <div className="debug-toolbar" role="group" aria-label="Sample debug controls"><span className="debug-config"><Play size={12} fill="currentColor" /> Debug session view</span><button title="Show debug output" aria-label="Show debug output" onClick={() => { setPanelVisible(true); setPanelTab('output') }}><Radio size={13} /></button><button title="Show problems" aria-label="Show problems" onClick={() => { setPanelVisible(true); setPanelTab('problems') }}><AlertCircle size={13} /></button></div>
                <div className="debug-paused"><span className="debug-paused-dot" /> Paused on breakpoint</div>
                {([['VARIABLES', debugSnapshot.variables], ['WATCH', debugSnapshot.watch]] as const).map(([title, rows]) => <section key={title} className="debug-section"><div className="source-group-title"><ChevronDown size={13} /> {title}</div>{rows.map((row) => <div className="debug-row" key={row.name}><span className="debug-name">{row.name}</span><span className="debug-value">{row.value}</span></div>)}</section>)}
                <section className="debug-section"><div className="source-group-title"><ChevronDown size={13} /> CALL STACK</div>{debugSnapshot.callStack.map((frame, index) => <button className={`debug-frame ${index === 0 ? 'current' : ''}`} key={frame.name} onClick={() => { const target = files.find((file) => file.path.endsWith(frame.location.split(':')[0])); if (target) openFile(target) }}><span>{frame.name}</span><small>{frame.location}</small></button>)}</section>
                <section className="debug-section"><div className="source-group-title"><ChevronDown size={13} /> BREAKPOINTS</div>{debugSnapshot.breakpoints.map((breakpoint) => <div className="debug-row" key={breakpoint.file}><span className={`debug-bp ${breakpoint.enabled ? 'on' : ''}`} /><span className="debug-name">{breakpoint.file}</span><span className="debug-value">{breakpoint.line}</span></div>)}</section>
              </div> : <div className="dev-tools-panel"><div className="dev-tools-heading"><Bug size={15} /> Run and debug</div><p>No paused session in this scene. The Debugging Workspace scene shows variables, watch expressions and the call stack.</p><button onClick={() => selectScene('debugging')}><Play size={13} /> Open debugging scene</button><button onClick={() => { setPanelVisible(true); setPanelTab('problems') }}><AlertCircle size={13} /> Show diagnostics</button><div className="dev-tool-hint"><Shield size={13} /> Sample workspace only. No project code is executed.</div></div>)}
              {activityView === 'extensions' && <div className="dev-tools-panel"><div className="dev-tools-heading"><Grip size={15} /> Workspace tools</div><p>Everything here runs locally in this tab.</p><button onClick={() => { setPanelVisible(true); setPanelTab('terminal') }}><TerminalIcon size={13} /> Sample terminal</button><button onClick={() => setPreviewReload((count) => count + 1)}><RefreshCw size={13} /> Refresh preview</button><div className="dev-tool-hint"><Zap size={13} /> Scene changes never control other applications.</div></div>}
            </motion.aside>}
          </AnimatePresence>

          <section className="dev-main-column">
            <div className="dev-editor-preview-row">
              <section className="dev-editor-column" aria-label="Code editor">
                <div className="dev-tabs-row">
                  <div className="dev-editor-tabs" role="tablist" aria-label="Open files"><AnimatePresence initial={false}>{openTabs.map((path) => {
                    const file = files.find((entry) => entry.path === path)
                    if (!file) return null
                    return <motion.div layout key={path} className={`dev-editor-tab-wrap ${path === activeFilePath ? 'selected' : ''}`} initial={reducedMotion ? false : { opacity: 0, x: 7 }} animate={{ opacity: 1, x: 0 }} exit={reducedMotion ? undefined : { opacity: 0, scale: 0.95 }} transition={{ duration: reducedMotion ? 0 : 0.14 }}><button type="button" role="tab" aria-selected={path === activeFilePath} className="dev-editor-tab" onClick={() => setActiveFile(sceneId, path)}>{fileIcon(path)}<span>{fileName(path)}</span>{userEdited(file) && <i className="tab-dirty-dot" />}</button><button type="button" className="tab-close" disabled={openTabs.length <= 1} aria-label={`Close ${fileName(path)}`} onClick={() => closeTab(path)}><X size={12} /></button></motion.div>
                  })}</AnimatePresence></div>
                  <button className="dev-tab-more" aria-label="Open file list" title="Open file list" onClick={() => { setActivityView('explorer'); setSidebarVisible(true) }}><ChevronDown size={14} /></button>
                </div>
                <div className="dev-editor-breadcrumb"><span>calm-workspace</span><ChevronRight size={12} />{activeFile.path.split('/').map((part, index, parts) => <span key={`${part}-${index}`} className={index === parts.length - 1 ? 'current' : ''}>{part}{index < parts.length - 1 && <ChevronRight size={11} />}</span>)}</div>
                <Suspense fallback={<div className="monaco-loading"><span className="devspace-spinner" /> Loading Monaco Editor…</div>}><DevSpaceCodeEditor sceneId={sceneId} file={activeFile} highlight={layout.highlight?.path === activeFile.path ? layout.highlight : undefined} /></Suspense>
              </section>

              <motion.section className={`dev-preview-column ${previewVisible ? '' : 'preview-collapsed'}`} key={`preview-${sceneId}-${previewReload}`} initial={reducedMotion ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.2 }} aria-label="Interactive browser preview">
                <div className="dev-preview-toolbar"><span className="preview-browser-dots"><i /><i /><i /></span><div className="preview-url"><Shield size={11} /><span>preview.local</span><span className="preview-url-path">{scene.preview.path}</span></div><button title="Reload preview" aria-label="Reload preview" onClick={() => setPreviewReload((count) => count + 1)}><RefreshCw size={13} /></button></div>
                <div className="dev-preview-title"><span><span className="preview-live-dot" /> BROWSER PREVIEW</span><button title={previewVisible ? 'Hide preview panel' : 'Show preview panel'} aria-label={previewVisible ? 'Hide preview panel' : 'Show preview panel'} aria-expanded={previewVisible} onClick={() => setPreviewVisible((visible) => !visible)}><PanelBottomClose size={13} /></button></div>
                <div className="dev-preview-content"><AnimatePresence mode="wait" initial={false}><motion.div key={sceneId} className={`scene-preview scene-preview-${sceneId}`} initial={reducedMotion ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -4 }} transition={{ duration: reducedMotion ? 0 : 0.18 }}><ScenePreviewPanel key={`${sceneId}-${previewReload}`} sceneId={sceneId} /></motion.div></AnimatePresence></div>
                <div className="dev-preview-footer"><span>{scene.preview.title}</span><span className="preview-local-note">Local sample</span></div>
              </motion.section>
            </div>

            <section className={`dev-bottom-panel ${panelVisible ? '' : 'is-hidden'}`} aria-label="Integrated output panel">
              <div className="dev-panel-header">
                <div className="dev-panel-tabs" role="tablist" aria-label="Output panel tabs">{([
                  ['problems', 'Problems', AlertCircle, scene.problems.length],
                  ['output', 'Output', Radio, null],
                  ['terminal', 'Terminal', TerminalIcon, null],
                ] as const).map(([tab, label, Icon, count]) => <button role="tab" aria-selected={panelTab === tab} className={panelTab === tab ? 'active' : ''} key={tab} onClick={() => { setPanelTab(tab); setPanelVisible(true) }}><Icon size={13} />{label}{count !== null && <span className="problem-count">{count}</span>}</button>)}</div>
                <div className="dev-panel-actions"><button title="Scroll to latest output" aria-label="Scroll to latest output" onClick={() => document.querySelector('.terminal-stream')?.scrollTo({ top: document.querySelector('.terminal-stream')?.scrollHeight, behavior: 'smooth' })}><ArrowDown size={13} /></button><button title="Hide panel" aria-label="Hide panel" onClick={() => setPanelVisible(false)}><PanelBottomClose size={14} /></button></div>
              </div>
              <AnimatePresence mode="wait" initial={false}><motion.div className="dev-panel-body" key={panelTab} initial={reducedMotion ? false : { opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.13 }}>
                {panelTab === 'terminal' && <DevSpaceTerminal sceneId={sceneId} lines={terminalLines} onLinesChange={setTerminalLines} />}
                {panelTab === 'problems' && <div className="dev-problems-list">{scene.problems.length ? scene.problems.map((problem, index) => <button key={`${problem.file}-${problem.line}-${index}`} onClick={() => openFile(files.find((file) => file.path.endsWith(problem.file)) ?? activeFile)}><span className={`problem-severity severity-${problem.severity}`}><AlertCircle size={14} /></span><span>{problem.message}<small>{problem.file} · line {problem.line}</small></span><ChevronRight size={13} /></button>) : <div className="dev-no-problems"><Check size={15} /> No problems detected in this sample scene.</div>}</div>}
                {panelTab === 'output' && <div className="dev-output-list">{scene.output.map((line, index) => <div key={`${sceneId}-${index}`}><span>{String(index + 1).padStart(2, '0')}</span>{line}</div>)}</div>}
              </motion.div></AnimatePresence>
            </section>
            {!panelVisible && <button className="dev-reopen-panel" onClick={() => setPanelVisible(true)}><PanelBottomOpen size={13} /> Show panel</button>}
          </section>
        </div>

        <footer className="dev-statusbar">
          <div className="dev-status-left"><span className="status-remote">{sceneId === 'debugging' ? <><Bug size={12} /> Debugging</> : <><Radio size={12} /> Local workspace</>}</span><span><GitBranch size={12} /> {scene.branch}</span><span><GitCommitHorizontal size={12} /> main</span><button onClick={() => { setActivityView('source'); setSidebarVisible(true) }}><AlertCircle size={12} /> {scene.problems.filter((problem) => problem.severity === 'error').length} <AlertCircle size={12} /> {scene.problems.filter((problem) => problem.severity === 'warning').length}</button></div>
          <div className="dev-status-right"><SceneCountdown /><span>{formatLanguage(activeFile.language)}</span><span>UTF-8</span><span>Spaces: 2</span><button onClick={() => { setPanelVisible((visible) => !visible); if (!panelVisible) setPanelTab('terminal') }}><TerminalIcon size={13} /> Terminal</button></div>
        </footer>

        <div className="dev-scene-controls">
          <div className="scene-nav-buttons"><button onClick={() => changeScene(sceneIndex - 1)} title="Previous scene" aria-label="Previous scene"><ArrowLeft size={14} /></button><button onClick={() => changeScene(sceneIndex + 1)} title="Next scene" aria-label="Next scene"><ArrowRight size={14} /></button></div>
          <div className="scene-dots" role="tablist" aria-label="Scenes">{devspaceScenes.map((entry, index) => <button key={entry.id} role="tab" aria-selected={entry.id === sceneId} aria-label={`Scene ${index + 1}: ${entry.label}`} title={entry.label} className={entry.id === sceneId ? 'active' : ''} onClick={() => selectScene(entry.id)} />)}</div>
          <div className="scene-current-copy"><span>SCENE {String(sceneIndex + 1).padStart(2, '0')} / {String(devspaceScenes.length).padStart(2, '0')}</span><strong>{scene.label}</strong><small>{scene.description}</small></div>
          <div className="scene-control-separator" />
          {autoMode && <button className="scene-pause-button" onClick={() => paused ? resumeScene() : pauseScene()} aria-label={paused ? 'Resume scene switching' : 'Pause scene switching'} title={paused ? 'Resume automatic scene switching' : 'Pause automatic scene switching'}>{paused ? <Play size={13} fill="currentColor" /> : <span className="pause-glyph">Ⅱ</span>}{paused ? 'Resume' : 'Pause'}</button>}
          <label className="scene-duration"><span>INTERVAL</span><select aria-label="Scene interval mode" value={randomize ? 'random' : String(durationSeconds)} onChange={(event) => event.target.value === 'random' ? setRandomize(true) : (setRandomize(false), setDuration(Number(event.target.value)))}><option value="random">Random · 90–120s</option><option value="90">90 seconds</option><option value="105">105 seconds</option><option value="120">120 seconds</option></select><ChevronDown size={12} /></label>
          <label className="scene-duration-range" title="Set a fixed scene interval from 90 to 120 seconds"><input type="range" min="90" max="120" value={durationSeconds} onChange={(event) => { setRandomize(false); setDuration(Number(event.target.value)) }} aria-label="Fixed scene interval seconds" /><span>{durationSeconds}s</span></label>
          <div className="scene-mode-switch" role="group" aria-label="Scene switching mode"><button className={autoMode ? 'selected' : ''} onClick={() => setAutoMode(true)}>AUTO</button><button className={!autoMode ? 'selected' : ''} onClick={() => setAutoMode(false)}>MANUAL</button></div>
        </div>
        <AnimatePresence>
          {sceneToast && <motion.div key={sceneToast} className="dev-scene-toast" role="status" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
            <span className="scene-toast-index">{String(devspaceScenes.findIndex((entry) => entry.id === sceneToast) + 1).padStart(2, '0')}</span>
            <span><small>NOW SHOWING</small><strong>{getDevspaceScene(sceneToast).label}</strong></span>
          </motion.div>}
        </AnimatePresence>
        <AnimatePresence>
          {sceneToast && !reducedMotion && <motion.div key={`veil-${sceneToast}`} className="dev-scene-veil" aria-hidden="true" initial={{ opacity: 0.5 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }} />}
        </AnimatePresence>
      </main>
    </MotionConfig>
  )

  return workspaceContent
}

function MoreHorizontalIcon() {
  return <MoreHorizontal size={15} className="dev-tree-more" />
}

