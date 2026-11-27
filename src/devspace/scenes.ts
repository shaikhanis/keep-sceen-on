import type { DevspaceSceneId, DevspaceTerminalLine } from '../types'
import { devspaceExtraFiles } from './sceneLayouts'

export interface DevspaceFile {
  path: string
  language: string
  contents: string
}

export interface DevspaceScene {
  id: DevspaceSceneId
  label: string
  shortLabel: string
  description: string
  branch: string
  files: DevspaceFile[]
  terminal: string[]
  problems: Array<{ severity: 'error' | 'warning' | 'info'; file: string; line: number; message: string }>
  output: string[]
  preview: { title: string; path: string; kind: 'react' | 'javascript' | 'web' | 'api' | 'git' | 'debug' }
  defaultPanel: 'terminal' | 'problems' | 'output'
  commands: Record<string, string[]>
}

const line = (kind: DevspaceTerminalLine['kind'], text: string, id: string): DevspaceTerminalLine => ({ kind, text, id })

export const devspaceScenes: DevspaceScene[] = [
  {
    id: 'react',
    label: 'React Development',
    shortLabel: 'React',
    description: 'Component architecture · TypeScript · Vite',
    branch: 'feature/component-library',
    files: [
      { path: 'src/App.tsx', language: 'typescript', contents: `import { useState } from 'react';\nimport { TaskList } from './components/TaskList';\nimport { WorkspaceHeader } from './components/WorkspaceHeader';\n\nexport function App() {\n  const [activeView, setActiveView] = useState('today');\n\n  return (\n    <main className=\"workspace\">\n      <WorkspaceHeader view={activeView} onViewChange={setActiveView} />\n      <TaskList filter={activeView} />\n    </main>\n  );\n}` },
      { path: 'src/components/TaskList.tsx', language: 'typescript', contents: `import { useMemo } from 'react';\nimport type { Task } from '../types';\n\ninterface TaskListProps {\n  filter: string;\n}\n\nexport function TaskList({ filter }: TaskListProps) {\n  const tasks = useMemo(() => selectTasks(filter), [filter]);\n\n  return (\n    <ul className=\"task-list\" aria-label=\"Your tasks\">\n      {tasks.map((task: Task) => (\n        <li className=\"task-row\" key={task.id}>\n          <span className=\"task-status\" />\n          <span>{task.title}</span>\n        </li>\n      ))}\n    </ul>\n  );\n}\n\nfunction selectTasks(filter: string): Task[] {\n  return filter === 'today' ? todayTasks : allTasks;\n}` },
      { path: 'src/components/WorkspaceHeader.tsx', language: 'typescript', contents: `interface WorkspaceHeaderProps {\n  view: string;\n  onViewChange: (view: string) => void;\n}\n\nconst views = ['today', 'upcoming', 'completed'];\n\nexport function WorkspaceHeader({ view, onViewChange }: WorkspaceHeaderProps) {\n  return (\n    <header className=\"workspace-header\">\n      <h1>Good work, one step at a time.</h1>\n      <nav aria-label=\"Task views\">\n        {views.map((item) => (\n          <button key={item} aria-current={view === item} onClick={() => onViewChange(item)}>\n            {item}\n          </button>\n        ))}\n      </nav>\n    </header>\n  );\n}` },
      { path: 'src/types.ts', language: 'typescript', contents: `export interface Task {\n  id: string;\n  title: string;\n  completed: boolean;\n  dueAt?: number;\n}\n\nexport type TaskFilter = 'today' | 'upcoming' | 'completed';` },
      { path: 'package.json', language: 'json', contents: `{\n  \"name\": \"calm-workspace\",\n  \"private\": true,\n  \"scripts\": {\n    \"dev\": \"vite\",\n    \"test\": \"vitest run\",\n    \"build\": \"tsc -b && vite build\"\n  },\n  \"dependencies\": {\n    \"react\": \"^19.0.0\",\n    \"react-dom\": \"^19.0.0\"\n  }\n}` },
    ],
    terminal: ['$ npm run dev', 'VITE v6.4.6  ready in 212 ms', '➜  Local:   http://localhost:5173/', '➜  press h + enter to show help'],
    problems: [
      { severity: 'warning', file: 'TaskList.tsx', line: 18, message: 'Consider extracting task selection into a data hook.' },
    ],
    output: ['[vite] client connected.', '[hmr] ready in 212ms.', '[typescript] 0 errors in workspace.'],
    preview: { title: 'Focus Board', path: '/today', kind: 'react' },
    defaultPanel: 'terminal',
    commands: {
      'npm test': [' RUN  v3.2.4', '✓ src/components/TaskList.test.tsx (4 tests)', 'Test Files  1 passed (1)', 'Tests       4 passed (4)'],
      'npm run build': ['vite v6.4.6 building for production...', '✓ 42 modules transformed.', 'dist/index.html  0.48 kB │ gzip: 0.31 kB', '✓ built in 1.24s'],
      'npm run dev': ['VITE v6.4.6  ready in 212 ms', '➜  Local:   http://localhost:5173/'],
      'git status': ['On branch feature/component-library', 'Changes staged for review: 2 files'],
    },
  },
  {
    id: 'javascript',
    label: 'JavaScript Development',
    shortLabel: 'JavaScript',
    description: 'Modern JavaScript · Modules · Node.js',
    branch: 'feature/async-pipeline',
    files: [
      { path: 'src/index.js', language: 'javascript', contents: `import { createPipeline } from './pipeline.js';\nimport { createLogger } from './logger.js';\n\nconst logger = createLogger({ level: 'info' });\nconst pipeline = createPipeline({ concurrency: 4 });\n\npipeline\n  .use(async (job, next) => {\n    logger.info('processing job', { id: job.id });\n    const result = await next(job);\n    return { ...result, processedAt: Date.now() };\n  })\n  .on('complete', ({ duration }) => {\n    logger.info('pipeline complete', { duration });\n  });\n\nexport { pipeline };` },
      { path: 'src/pipeline.js', language: 'javascript', contents: `export function createPipeline({ concurrency = 2 } = {}) {\n  const handlers = [];\n  const listeners = new Map();\n\n  return {\n    use(handler) {\n      handlers.push(handler);\n      return this;\n    },\n    on(event, listener) {\n      listeners.set(event, listener);\n      return this;\n    },\n    async run(jobs) {\n      const startedAt = performance.now();\n      const results = await Promise.all(\n        jobs.slice(0, concurrency).map((job) => dispatch(job, handlers))\n      );\n      listeners.get('complete')?.({\n        results,\n        duration: performance.now() - startedAt,\n      });\n      return results;\n    },\n  };\n}\n\nasync function dispatch(job, handlers) {\n  const next = handlers.reduceRight((fn, handler) => (value) => handler(value, fn), async (value) => value);\n  return next(job);\n}` },
      { path: 'src/logger.js', language: 'javascript', contents: `const levels = ['debug', 'info', 'warn', 'error'];\n\nexport function createLogger({ level = 'info' } = {}) {\n  const threshold = levels.indexOf(level);\n\n  return Object.fromEntries(levels.map((name, index) => [\n    name,\n    (message, context = {}) => {\n      if (index >= threshold) {\n        console[name]({ time: new Date().toISOString(), message, ...context });\n      }\n    },\n  ]));\n}` },
      { path: 'test/pipeline.test.js', language: 'javascript', contents: `import { describe, expect, it, vi } from 'vitest';\nimport { createPipeline } from '../src/pipeline.js';\n\ndescribe('job pipeline', () => {\n  it('runs registered middleware in order', async () => {\n    const pipeline = createPipeline({ concurrency: 2 });\n    const observe = vi.fn(async (job, next) => next({ ...job, seen: true }));\n\n    pipeline.use(observe);\n    const [result] = await pipeline.run([{ id: 'job-1' }]);\n\n    expect(result.seen).toBe(true);\n    expect(observe).toHaveBeenCalledOnce();\n  });\n});` },
    ],
    terminal: ['$ node --test', '▶ job pipeline', '  ✔ runs middleware in order (2.1ms)', 'ℹ tests 1  ·  pass 1  ·  fail 0'],
    problems: [],
    output: ['[pipeline] registered middleware: 1', '[pipeline] concurrency limit: 4', '[logger] level set to info'],
    preview: { title: 'Job Monitor', path: '/jobs', kind: 'javascript' },
    defaultPanel: 'output',
    commands: {
      'npm test': [' RUN  v3.2.4', '✓ test/pipeline.test.js (1 test)', 'Tests       1 passed (1)'],
      'node --test': ['▶ job pipeline', '✔ runs middleware in order (2.1ms)', 'ℹ pass 1 · fail 0'],
      'npm run build': ['Bundling ES modules...', '✓ 12 modules bundled.', 'dist/index.js  4.12 kB │ gzip: 1.72 kB'],
      'git status': ['On branch feature/async-pipeline', 'Changes not staged for commit: src/pipeline.js'],
    },
  },
  {
    id: 'html-css',
    label: 'HTML/CSS Development',
    shortLabel: 'HTML / CSS',
    description: 'Semantic markup · Modern CSS · Accessibility',
    branch: 'feature/responsive-layout',
    files: [
      { path: 'index.html', language: 'html', contents: `<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n    <title>Field Notes — A quieter inbox</title>\n    <link rel=\"stylesheet\" href=\"/styles/main.css\" />\n  </head>\n  <body>\n    <main class=\"inbox-shell\">\n      <aside class=\"sidebar\" aria-label=\"Mailbox folders\">\n        <a class=\"brand\" href=\"/\">fieldnotes</a>\n        <nav id=\"mailbox-folders\"></nav>\n      </aside>\n      <section class=\"message-list\" aria-label=\"Messages\">\n        <header class=\"list-header\"><h1>Good morning.</h1></header>\n        <div id=\"messages\"></div>\n      </section>\n    </main>\n    <script type=\"module\" src=\"/src/main.js\"></script>\n  </body>\n</html>` },
      { path: 'styles/main.css', language: 'css', contents: `:root {\n  color-scheme: light;\n  font-family: \"DM Sans\", sans-serif;\n  --ink: #253026;\n  --muted: #788075;\n  --paper: #f7f8f3;\n  --line: #e7e9e1;\n}\n\n* { box-sizing: border-box; }\nbody { margin: 0; color: var(--ink); background: var(--paper); }\n\n.inbox-shell {\n  display: grid;\n  min-height: 100vh;\n  grid-template-columns: 248px minmax(0, 1fr);\n}\n\n.message-list { padding: clamp(24px, 5vw, 64px); }\n.message-row { display: grid; grid-template-columns: 1fr auto; gap: 16px; padding: 18px 0; border-bottom: 1px solid var(--line); }\n@media (max-width: 720px) {\n  .inbox-shell { grid-template-columns: 1fr; }\n  .sidebar { display: none; }\n}` },
      { path: 'src/main.js', language: 'javascript', contents: `const messages = [\n  { sender: 'Studio North', subject: 'A few quiet ideas for spring' },\n  { sender: 'Mina Patel', subject: 'The sketches are ready' },\n  { sender: 'Field Notes', subject: 'Your Friday reading list' },\n];\n\nconst list = document.querySelector('#messages');\n\nfor (const { sender, subject } of messages) {\n  const row = document.createElement('article');\n  const senderLabel = document.createElement('strong');\n  const subjectLabel = document.createElement('span');\n\n  row.className = 'message-row';\n  senderLabel.textContent = sender;\n  subjectLabel.textContent = subject;\n  row.append(senderLabel, subjectLabel);\n  list?.append(row);\n}` },
      { path: 'README.md', language: 'markdown', contents: `# Field Notes\n\nA quieter inbox for people who prefer fewer interruptions.\n\n## Design principles\n\n- Semantic HTML before decorative wrappers.\n- Readable at 320px and up.\n- Keyboard-accessible folder navigation.\n- Reduced-motion friendly transitions.` },
    ],
    terminal: ['$ npm run dev', 'VITE v6.4.6  ready in 188 ms', '➜  Local:   http://localhost:5173/', '[css] responsive layout compiled'],
    problems: [
      { severity: 'info', file: 'index.html', line: 12, message: 'Main landmark is present and labeled.' },
    ],
    output: ['[vite] page reload index.html', '[css] 1 stylesheet updated.', '[a11y] semantic landmarks checked.'],
    preview: { title: 'Field Notes', path: '/', kind: 'web' },
    defaultPanel: 'terminal',
    commands: {
      'npm test': ['✓ Markup checks: 6 assertions passed.', '✓ Responsive tokens are available.'],
      'npm run dev': ['VITE v6.4.6  ready in 188 ms', '➜  Local:   http://localhost:5173/'],
      'npm run build': ['✓ HTML optimized.', '✓ CSS minified: 3.8 kB.', 'dist/index.html  1.02 kB'],
      'git status': ['On branch feature/responsive-layout', 'Modified: index.html, styles/main.css'],
    },
  },
  {
    id: 'api',
    label: 'API Development',
    shortLabel: 'API',
    description: 'Typed routes · Validation · Observable services',
    branch: 'feature/notes-api',
    files: [
      { path: 'src/routes/notes.ts', language: 'typescript', contents: `import { Router } from 'express';\nimport { z } from 'zod';\nimport { noteService } from '../services/noteService';\n\nconst createNoteSchema = z.object({\n  title: z.string().trim().min(1).max(120),\n  body: z.string().max(20_000).default(''),\n});\n\nexport const notesRouter = Router();\n\nnotesRouter.get('/', async (_request, response, next) => {\n  try {\n    response.json({ data: await noteService.list() });\n  } catch (error) {\n    next(error);\n  }\n});\n\nnotesRouter.post('/', async (request, response, next) => {\n  const parsed = createNoteSchema.safeParse(request.body);\n  if (!parsed.success) return response.status(400).json({ error: parsed.error.flatten() });\n  try {\n    response.status(201).json({ data: await noteService.create(parsed.data) });\n  } catch (error) {\n    next(error);\n  }\n});` },
      { path: 'src/services/noteService.ts', language: 'typescript', contents: `import { db } from '../database';\nimport type { NewNote } from '../types';\n\nexport const noteService = {\n  async list() {\n    return db.note.findMany({ orderBy: { updatedAt: 'desc' } });\n  },\n  async create(input: NewNote) {\n    return db.note.create({\n      data: { ...input, updatedAt: new Date() },\n    });\n  },\n};` },
      { path: 'src/app.ts', language: 'typescript', contents: `import express from 'express';\nimport { notesRouter } from './routes/notes';\n\nexport const app = express();\napp.disable('x-powered-by');\napp.use(express.json({ limit: '32kb' }));\napp.use('/api/notes', notesRouter);\n\napp.get('/health', (_request, response) => {\n  response.json({ status: 'ok', service: 'notes-api' });\n});` },
      { path: 'openapi.yaml', language: 'yaml', contents: `openapi: 3.1.0\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths:\n  /api/notes:\n    get:\n      summary: List notes\n      responses:\n        '200':\n          description: A list of notes\n    post:\n      summary: Create a note\n      responses:\n        '201':\n          description: Note created\n        '400':\n          description: Request validation failed` },
    ],
    terminal: ['$ npm run dev', '[api] listening on http://localhost:4100', '[api] GET /health → 200  3ms', '[db] connection pool ready (5 connections)'],
    problems: [
      { severity: 'warning', file: 'notes.ts', line: 21, message: 'Add a request ID to validation error responses.' },
      { severity: 'info', file: 'openapi.yaml', line: 1, message: 'OpenAPI document parsed successfully.' },
    ],
    output: ['[api] GET /health 200 3ms', '[api] GET /api/notes 200 18ms', '[validation] request body accepted'],
    preview: { title: 'API Explorer', path: '/api/notes', kind: 'api' },
    defaultPanel: 'problems',
    commands: {
      'npm test': ['✓ test/notes.routes.test.ts (8 tests)', '✓ test/validation.test.ts (5 tests)', 'Tests 2 files passed'],
      'npm run dev': ['[api] listening on http://localhost:4100', '[db] connection pool ready'],
      'npm run build': ['tsc -b', '✓ TypeScript compilation completed.', 'dist/app.js  18.42 kB'],
      'curl http://localhost:4100/health': ['{"status":"ok","service":"notes-api"}'],
    },
  },
  {
    id: 'git',
    label: 'Git Workflow',
    shortLabel: 'Git',
    description: 'Review changes · Branches · Clear commits',
    branch: 'feature/editor-layout',
    files: [
      { path: '.git/HEAD', language: 'plaintext', contents: `ref: refs/heads/feature/editor-layout` },
      { path: '.gitignore', language: 'plaintext', contents: `node_modules/\ndist/\ncoverage/\n.env\n*.log\n.DS_Store` },
      { path: 'CHANGELOG.md', language: 'markdown', contents: `# Changelog\n\n## Unreleased\n\n### Added\n- Split editor and preview layout for wider screens.\n- Preserve the active file tab between scene visits.\n\n### Changed\n- Reduce toolbar height and improve keyboard focus states.\n\n### Fixed\n- Keep the preview panel inside the viewport at laptop widths.` },
      { path: 'scripts/review-checklist.md', language: 'markdown', contents: `# Review checklist\n\n- [ ] Tests cover the new layout behavior.\n- [ ] No unrelated formatting changes.\n- [ ] Keyboard and reduced-motion behavior checked.\n- [ ] Preview and editor remain usable at 1280px.\n- [ ] Commit message describes the user-facing change.` },
    ],
    terminal: ['$ git status --short', ' M src/components/EditorLayout.tsx', ' M src/styles/workbench.css', '?? src/components/PreviewPane.tsx', '$ git diff --stat  # sample output', ' 3 files changed, 86 insertions(+), 24 deletions(-)'],
    problems: [],
    output: ['[git] branch: feature/editor-layout', '[git] working tree contains 2 modified files.', '[review] checklist: 3 of 5 items remaining.'],
    preview: { title: 'Change Review', path: '/changes', kind: 'git' },
    defaultPanel: 'output',
    commands: {
      'git status': ['On branch feature/editor-layout', 'Changes not staged for commit:', '  modified: src/components/EditorLayout.tsx', '  modified: src/styles/workbench.css', 'Untracked files: src/components/PreviewPane.tsx'],
      'git diff --stat': ['src/components/EditorLayout.tsx | 54 ++++++++++++++++++---', 'src/styles/workbench.css     | 31 ++++++++++++', '2 files changed, 68 insertions(+), 17 deletions(-)'],
      'git log --oneline': ['a72d108 feat: add preview pane', '4c51f3b refactor: extract editor layout', 'e3f09d2 chore: update workspace tokens'],
      'npm test': ['✓ editor-layout.test.tsx (6 tests)', '✓ preview-pane.test.tsx (4 tests)', 'Tests 2 files passed'],
    },
  },
  {
    id: 'debugging',
    label: 'Debugging Workspace',
    shortLabel: 'Debug',
    description: 'Trace the state · Reproduce · Verify the fix',
    branch: 'bugfix/stale-session-state',
    files: [
      { path: 'src/hooks/useSession.ts', language: 'typescript', contents: `import { useEffect, useState } from 'react';\nimport { sessionClient } from '../services/sessionClient';\nimport type { Session } from '../types';\n\nexport function useSession(sessionId: string) {\n  const [session, setSession] = useState<Session | null>(null);\n  const [error, setError] = useState<Error | null>(null);\n\n  useEffect(() => {\n    const controller = new AbortController();\n    setSession(null);\n    setError(null);\n\n    sessionClient.get(sessionId, { signal: controller.signal })\n      .then(setSession)\n      .catch((cause: Error) => {\n        if (cause.name !== 'AbortError') setError(cause);\n      });\n\n    return () => controller.abort();\n  }, [sessionId]);\n\n  return { session, error, isLoading: !session && !error };\n}` },
      { path: 'src/services/sessionClient.ts', language: 'typescript', contents: `export const sessionClient = {\n  async get(id: string, options: { signal?: AbortSignal } = {}) {\n    const response = await fetch(\`/api/sessions/\${encodeURIComponent(id)}\`, {\n      signal: options.signal,\n      headers: { Accept: 'application/json' },\n    });\n\n    if (!response.ok) {\n      throw new Error(\`Session request failed: \${response.status}\`);\n    }\n\n    return response.json();\n  },\n};` },
      { path: 'test/useSession.test.tsx', language: 'typescript', contents: `import { renderHook, waitFor } from '@testing-library/react';\nimport { expect, it, vi } from 'vitest';\nimport { useSession } from '../src/hooks/useSession';\n\nit('discards stale session data when the id changes', async () => {\n  const { result, rerender } = renderHook(\n    ({ id }) => useSession(id),\n    { initialProps: { id: 'session-a' } },\n  );\n\n  rerender({ id: 'session-b' });\n\n  await waitFor(() => expect(result.current.session?.id).toBe('session-b'));\n  expect(fetch).toHaveBeenCalledTimes(2);\n});` },
      { path: 'test/fixtures/session.json', language: 'json', contents: `{\n  \"id\": \"session-b\",\n  \"status\": \"active\",\n  \"updatedAt\": \"2026-03-16T10:42:00.000Z\",\n  \"metadata\": {\n    \"source\": \"session-detail-route\"\n  }\n}` },
    ],
    terminal: ['$ npm test -- useSession', ' FAIL  test/useSession.test.tsx', 'Expected: \"session-b\"', 'Received: \"session-a\"', '→ stale request completed after route changed'],
    problems: [
      { severity: 'error', file: 'useSession.ts', line: 16, message: 'Previous request can update state after sessionId changes.' },
      { severity: 'warning', file: 'useSession.test.tsx', line: 17, message: 'Assert the aborted request does not replace the current result.' },
    ],
    output: ['[debug] route param changed: session-a → session-b', '[network] request session-a still pending', '[state] resolved value belongs to stale request'],
    preview: { title: 'Session Inspector', path: '/sessions/session-b', kind: 'debug' },
    defaultPanel: 'problems',
    commands: {
      'npm test': [' RUN  v3.2.4', '✓ useSession.test.tsx (3 tests)', 'Tests       3 passed (3)'],
      'npm run dev': ['VITE v6.4.6  ready in 224 ms', 'Debugger attached · source maps enabled'],
      'npm run build': ['TypeScript check passed.', '✓ 56 modules transformed.', 'Build completed with 0 errors.'],
      'git status': ['On branch bugfix/stale-session-state', 'Modified: src/hooks/useSession.ts', 'Modified: test/useSession.test.tsx'],
    },
  },
]

// Merge the extra repository files and order each tree folders-first, like an editor explorer.
for (const scene of devspaceScenes) {
  for (const file of devspaceExtraFiles[scene.id] ?? []) {
    if (!scene.files.some((existing) => existing.path === file.path)) scene.files.push(file)
  }
  scene.files.sort((a, b) => {
    const aParts = a.path.split('/')
    const bParts = b.path.split('/')
    const length = Math.min(aParts.length, bParts.length)
    for (let index = 0; index < length; index += 1) {
      const aIsFolder = index < aParts.length - 1
      const bIsFolder = index < bParts.length - 1
      if (aParts[index] === bParts[index]) continue
      if (aIsFolder !== bIsFolder) return aIsFolder ? -1 : 1
      return aParts[index].localeCompare(bParts[index])
    }
    return aParts.length - bParts.length
  })
}

export function getDevspaceScene(id: DevspaceSceneId): DevspaceScene {
  return devspaceScenes.find((scene) => scene.id === id) ?? devspaceScenes[0]
}

export function getDevspaceSceneIndex(id: DevspaceSceneId): number {
  return devspaceScenes.findIndex((scene) => scene.id === id)
}

export function getSceneTerminalLines(scene: DevspaceScene): DevspaceTerminalLine[] {
  return scene.terminal.map((text, index) => line(
    text.startsWith('$') ? 'command' : text.startsWith('✓') || text.startsWith('✔') ? 'success' : 'output',
    text,
    `${scene.id}-seed-${index}`,
  ))
}

export function resolveSampleCommand(scene: DevspaceScene, command: string): string[] {
  const normalized = command.trim().replace(/\s+/g, ' ')
  if (normalized === 'help') return ['Available sample commands: npm test, npm run dev, npm run build, git status, git diff --stat, git log --oneline.']
  if (normalized === 'clear') return []
  return scene.commands[normalized] ?? [`No sample output configured for "${normalized}". This preview terminal does not execute system commands.`]
}
