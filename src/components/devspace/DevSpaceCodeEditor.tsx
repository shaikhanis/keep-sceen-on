import { memo, useEffect, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import '../../devspace/monacoSetup'
import { useAppStore } from '../../store/useAppStore'
import type { DevspaceSceneId } from '../../types'
import type { DevspaceFile } from '../../devspace/scenes'

type MonacoEditor = Parameters<OnMount>[0]

interface DevSpaceCodeEditorProps {
  sceneId: DevspaceSceneId
  file: DevspaceFile
  /** Lines to decorate: a paused breakpoint or the added lines of a diff. */
  highlight?: { lines: number[]; kind: 'breakpoint' | 'added' }
}

function DevSpaceCodeEditor({ sceneId, file, highlight }: DevSpaceCodeEditorProps) {
  const fileKey = `${sceneId}/${file.path}`
  const savedContent = useAppStore((state) => state.devspaceFileContents[fileKey] ?? file.contents)
  const saveContent = useAppStore((state) => state.updateDevspaceFile)
  const [value, setValue] = useState(savedContent)
  const latestEdit = useRef<{ key: string; content: string } | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editorRef = useRef<MonacoEditor | null>(null)
  const decorations = useRef<ReturnType<MonacoEditor['createDecorationsCollection']> | null>(null)
  const [mounted, setMounted] = useState(false)
  const highlightKey = highlight ? `${highlight.kind}:${highlight.lines.join(',')}` : ''

  useEffect(() => {
    const editor = editorRef.current
    if (!editor || !mounted) return
    decorations.current?.clear()
    if (!highlight) return
    const lineCount = editor.getModel()?.getLineCount() ?? 0
    decorations.current = editor.createDecorationsCollection(highlight.lines.filter((line) => line <= lineCount).map((line) => ({
      range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
      options: highlight.kind === 'breakpoint'
        ? { isWholeLine: true, className: 'dev-line-paused', glyphMarginClassName: 'dev-glyph-breakpoint', glyphMarginHoverMessage: { value: 'Paused on breakpoint (sample)' } }
        : { isWholeLine: true, className: 'dev-line-added', linesDecorationsClassName: 'dev-gutter-added' },
    })))
    if (highlight.kind === 'breakpoint' && highlight.lines[0]) editor.revealLineInCenterIfOutsideViewport(highlight.lines[0])
    // highlightKey captures the highlight contents; fileKey re-applies after a model switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileKey, highlightKey, mounted])

  useEffect(() => () => {
    decorations.current?.clear()
    editorRef.current = null
  }, [])

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor
    setMounted(true)
  }

  useEffect(() => {
    setValue(savedContent)
  }, [fileKey, savedContent])

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    if (latestEdit.current?.key === fileKey) {
      saveContent(fileKey, latestEdit.current.content)
      latestEdit.current = null
    }
  }, [fileKey, saveContent])

  const handleChange = (nextValue: string | undefined) => {
    const next = nextValue ?? ''
    setValue(next)
    latestEdit.current = { key: fileKey, content: next }
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      saveContent(fileKey, next)
      if (latestEdit.current?.key === fileKey) latestEdit.current = null
    }, 350)
  }

  return (
    <div className="dev-editor-surface" aria-label={`Code editor: ${file.path}`}>
      <Editor
        height="100%"
        path={fileKey}
        language={file.language}
        value={value}
        theme="devspace-vscode-dark"
        onChange={handleChange}
        onMount={handleMount}
        loading={<div className="monaco-loading"><span className="devspace-spinner" /> Loading editor…</div>}
        options={{
          automaticLayout: true,
          fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
          fontSize: 13,
          fontLigatures: true,
          lineHeight: 21,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          renderLineHighlight: 'line',
          bracketPairColorization: { enabled: true },
          guides: { bracketPairs: true, indentation: true },
          padding: { top: 14, bottom: 18 },
          tabSize: 2,
          wordWrap: 'off',
          folding: true,
          glyphMargin: true,
          overviewRulerLanes: 0,
          scrollbar: { verticalScrollbarSize: 9, horizontalScrollbarSize: 9 },
          stickyScroll: { enabled: true },
          ariaLabel: `Monaco code editor for ${file.path}`,
        }}
      />
    </div>
  )
}

export default memo(DevSpaceCodeEditor)
