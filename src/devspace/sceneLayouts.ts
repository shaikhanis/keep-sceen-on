import type { DevspaceSceneId } from '../types'
import type { DevspaceFile } from './scenes'

// ---------------------------------------------------------------------------
// Per-scene workbench configuration
// ---------------------------------------------------------------------------

export type DevspaceSidebarView = 'explorer' | 'search' | 'source' | 'debug' | 'extensions'
export type DevspaceChangeStatus = 'M' | 'A' | 'U' | 'D'

export interface DevspaceSceneLayout {
  /** Sidebar view opened when the scene starts. */
  sidebar: DevspaceSidebarView
  /** Editor tabs opened when the scene starts (first entry is focused). */
  openFiles: string[]
  /** Whether the browser preview is visible when the scene starts. */
  preview: boolean
  /** Sample working-tree changes shown in Source Control. */
  changes: Array<{ path: string; status: DevspaceChangeStatus }>
  /** Lines highlighted in the editor (a breakpoint, or added lines in a diff). */
  highlight?: { path: string; lines: number[]; kind: 'breakpoint' | 'added' }
}

export const devspaceSceneLayouts: Record<DevspaceSceneId, DevspaceSceneLayout> = {
  react: {
    sidebar: 'explorer',
    openFiles: ['src/components/TaskList.tsx', 'src/App.tsx', 'src/types.ts'],
    preview: true,
    changes: [{ path: 'src/components/TaskList.tsx', status: 'M' }, { path: 'src/types.ts', status: 'M' }],
  },
  javascript: {
    sidebar: 'explorer',
    openFiles: ['src/pipeline.js', 'test/pipeline.test.js'],
    preview: true,
    changes: [{ path: 'src/pipeline.js', status: 'M' }, { path: 'test/pipeline.test.js', status: 'A' }],
  },
  'html-css': {
    sidebar: 'explorer',
    openFiles: ['styles/main.css', 'index.html'],
    preview: true,
    changes: [{ path: 'styles/main.css', status: 'M' }],
  },
  api: {
    sidebar: 'explorer',
    openFiles: ['src/routes/notes.ts', 'src/services/noteService.ts', 'openapi.yaml'],
    preview: true,
    changes: [{ path: 'src/routes/notes.ts', status: 'M' }, { path: 'openapi.yaml', status: 'M' }],
  },
  git: {
    sidebar: 'source',
    openFiles: ['src/components/EditorLayout.tsx', 'src/styles/workbench.css', 'CHANGELOG.md'],
    preview: true,
    changes: [
      { path: 'src/components/EditorLayout.tsx', status: 'M' },
      { path: 'src/styles/workbench.css', status: 'M' },
      { path: 'src/components/PreviewPane.tsx', status: 'U' },
    ],
    highlight: { path: 'src/components/EditorLayout.tsx', lines: [9, 10, 11, 18, 19, 20, 21, 22], kind: 'added' },
  },
  debugging: {
    sidebar: 'debug',
    openFiles: ['src/hooks/useSession.ts', 'test/useSession.test.tsx'],
    preview: true,
    changes: [{ path: 'src/hooks/useSession.ts', status: 'M' }],
    highlight: { path: 'src/hooks/useSession.ts', lines: [14], kind: 'breakpoint' },
  },
}

/** Sample debugger state rendered in the Run and Debug sidebar. */
export const debugSnapshot = {
  variables: [
    { name: 'sessionId', value: '"session-b"' },
    { name: 'controller', value: 'AbortController {…}' },
    { name: 'session', value: 'null' },
    { name: 'error', value: 'null' },
  ],
  watch: [
    { name: 'controller.signal.aborted', value: 'false' },
    { name: 'session?.id', value: 'undefined' },
  ],
  callStack: [
    { name: 'useSession', location: 'useSession.ts:14' },
    { name: 'commitHookEffectListMount', location: 'react-dom.js' },
    { name: 'SessionDetail', location: 'SessionDetail.tsx:6' },
  ],
  breakpoints: [
    { file: 'useSession.ts', line: 14, enabled: true },
    { file: 'sessionClient.ts', line: 9, enabled: false },
  ],
}

/** Additional files so each project tree reads like a real repository. */
export const devspaceExtraFiles: Partial<Record<DevspaceSceneId, DevspaceFile[]>> = {
  react: [
    { path: 'index.html', language: 'html', contents: '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>Focus Board</title>\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>\n  </body>\n</html>' },
    { path: 'vite.config.ts', language: 'typescript', contents: "import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\n\nexport default defineConfig({\n  plugins: [react()],\n  server: { port: 5173 },\n});" },
    { path: 'tsconfig.json', language: 'json', contents: '{\n  "compilerOptions": {\n    "target": "ES2022",\n    "jsx": "react-jsx",\n    "module": "ESNext",\n    "moduleResolution": "bundler",\n    "strict": true\n  },\n  "include": ["src"]\n}' },
  ],
  javascript: [
    { path: 'package.json', language: 'json', contents: '{\n  "name": "job-pipeline",\n  "version": "0.4.0",\n  "type": "module",\n  "scripts": {\n    "start": "node src/index.js",\n    "test": "node --test"\n  }\n}' },
    { path: '.editorconfig', language: 'ini', contents: 'root = true\n\n[*]\nindent_style = space\nindent_size = 2\nend_of_line = lf\ninsert_final_newline = true' },
  ],
  'html-css': [
    { path: 'styles/tokens.css', language: 'css', contents: ':root {\n  --ink: #1f2420;\n  --paper: #f6f4ef;\n  --accent: #5b7a4c;\n  --radius: 14px;\n  --space-1: 4px;\n  --space-2: 8px;\n  --space-4: 16px;\n}' },
    { path: 'package.json', language: 'json', contents: '{\n  "name": "fieldnotes-site",\n  "private": true,\n  "scripts": {\n    "dev": "vite",\n    "build": "vite build"\n  },\n  "devDependencies": {\n    "vite": "^6.4.0"\n  }\n}' },
  ],
  api: [
    { path: 'package.json', language: 'json', contents: '{\n  "name": "notes-api",\n  "version": "1.2.0",\n  "type": "module",\n  "scripts": {\n    "dev": "tsx watch src/app.ts",\n    "test": "vitest run"\n  }\n}' },
    { path: '.env.example', language: 'ini', contents: '# Copy to .env and fill in locally. Never commit real values.\nPORT=3000\nDATABASE_URL=[REDACTED]' },
  ],
  git: [
    { path: 'src/components/EditorLayout.tsx', language: 'typescript', contents: "import { useState } from 'react';\nimport { PreviewPane } from './PreviewPane';\n\ninterface EditorLayoutProps {\n  editor: React.ReactNode;\n  previewUrl: string;\n}\n\nconst MIN_PREVIEW_WIDTH = 320;\nconst DEFAULT_SPLIT = 0.62;\n// Wider screens show the preview side by side.\n\nexport function EditorLayout({ editor, previewUrl }: EditorLayoutProps) {\n  const [split, setSplit] = useState(DEFAULT_SPLIT);\n\n  return (\n    <div className=\"editor-layout\" style={{ '--split': split } as React.CSSProperties}>\n      <section className=\"editor-layout__editor\">{editor}</section>\n      <PreviewPane\n        url={previewUrl}\n        minWidth={MIN_PREVIEW_WIDTH}\n        onResize={setSplit}\n      />\n    </div>\n  );\n}" },
    { path: 'src/components/PreviewPane.tsx', language: 'typescript', contents: "interface PreviewPaneProps {\n  url: string;\n  minWidth: number;\n  onResize: (split: number) => void;\n}\n\nexport function PreviewPane({ url, minWidth, onResize }: PreviewPaneProps) {\n  return (\n    <aside className=\"preview-pane\" style={{ minWidth }}>\n      <div className=\"preview-pane__bar\">{url}</div>\n      <iframe title=\"Preview\" src={url} sandbox=\"allow-scripts\" />\n      <button\n        className=\"preview-pane__handle\"\n        aria-label=\"Resize preview\"\n        onDoubleClick={() => onResize(0.62)}\n      />\n    </aside>\n  );\n}" },
    { path: 'src/styles/workbench.css', language: 'css', contents: '.editor-layout {\n  display: grid;\n  grid-template-columns: calc(var(--split) * 100%) 1fr;\n  height: 100%;\n}\n\n.editor-layout__editor {\n  min-width: 0;\n  border-right: 1px solid var(--border);\n}\n\n@media (max-width: 960px) {\n  .editor-layout {\n    grid-template-columns: 1fr;\n    grid-template-rows: 1fr 40%;\n  }\n}' },
  ],
  debugging: [
    { path: 'src/components/SessionDetail.tsx', language: 'typescript', contents: "import { useParams } from 'react-router-dom';\nimport { useSession } from '../hooks/useSession';\n\nexport function SessionDetail() {\n  const { id = '' } = useParams();\n  const { session, error, isLoading } = useSession(id);\n\n  if (isLoading) return <p className=\"muted\">Loading session…</p>;\n  if (error) return <p role=\"alert\">{error.message}</p>;\n\n  return (\n    <article>\n      <h1>{session?.id}</h1>\n      <p>Status: {session?.status}</p>\n    </article>\n  );\n}" },
    { path: '.vscode/launch.json', language: 'json', contents: '{\n  "version": "0.2.0",\n  "configurations": [\n    {\n      "type": "chrome",\n      "request": "launch",\n      "name": "Debug session view",\n      "url": "http://localhost:5173/sessions/session-b",\n      "webRoot": "${workspaceFolder}"\n    }\n  ]\n}' },
  ],
}
