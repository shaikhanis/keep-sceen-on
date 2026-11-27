import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/editor/editor.api'
import 'monaco-editor/languages/definitions/css/register'
import 'monaco-editor/languages/definitions/html/register'
import 'monaco-editor/languages/definitions/ini/register'
import 'monaco-editor/languages/definitions/javascript/register'
import 'monaco-editor/languages/definitions/markdown/register'
import 'monaco-editor/languages/definitions/typescript/register'
import 'monaco-editor/languages/definitions/yaml/register'
// Syntax highlighting only: language services (TS/CSS/HTML workers) are intentionally
// not registered. They add megabytes of worker code, burn CPU in the background and
// report false diagnostics for sample files whose imports do not exist.
// JSON tokenization ships with the JSON feature, so it is the one feature kept.
import 'monaco-editor/languages/features/json/register'
import editorWorker from 'monaco-editor/editor/editor.worker?worker'
import jsonWorker from 'monaco-editor/language/json/json.worker?worker'

globalThis.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'json') return new jsonWorker()
    return new editorWorker()
  },
}

loader.config({ monaco })

monaco.editor.defineTheme('devspace-vscode-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '687482', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'C586C0' },
    { token: 'string', foreground: 'CE9178' },
    { token: 'number', foreground: 'B5CEA8' },
    { token: 'type', foreground: '4EC9B0' },
  ],
  colors: {
    'editor.background': '#111318',
    'editor.foreground': '#D4D8E0',
    'editorLineNumber.foreground': '#505761',
    'editorLineNumber.activeForeground': '#AAB1BB',
    'editorGutter.background': '#111318',
    'editor.lineHighlightBackground': '#FFFFFF06',
    'editor.selectionBackground': '#264F78AA',
    'editorCursor.foreground': '#AECC8A',
    'editorIndentGuide.background1': '#272B33',
    'editorIndentGuide.activeBackground1': '#4C535D',
    'editorOverviewRuler.border': '#111318',
    'scrollbarSlider.background': '#FFFFFF18',
    'scrollbarSlider.hoverBackground': '#FFFFFF28',
  },
})

