export type SessionStatus = 'completed' | 'stopped'
export type SessionType = 'focus' | 'short-break' | 'long-break'
export type Theme = 'dark' | 'light'
export type TimerStatus = 'idle' | 'running' | 'paused'
export type DeveloperScene = 'flow' | 'grid' | 'terminal'
export type DevspaceSceneId = 'react' | 'javascript' | 'html-css' | 'api' | 'git' | 'debugging'
export type DevspacePanelTab = 'terminal' | 'problems' | 'output'

export interface DeveloperTask {
  id: string
  title: string
  completed: boolean
  createdAt: number
}

export interface DevspaceTerminalLine {
  id: string
  kind: 'command' | 'output' | 'success' | 'error' | 'muted'
  text: string
}

export interface SessionRecord {
  id: string
  startedAt: number
  endedAt: number
  plannedDuration: number
  duration: number
  status: SessionStatus
  type: SessionType
}

export interface TimerState {
  status: TimerStatus
  type: SessionType
  plannedDuration: number
  remainingMs: number
  startedAt: number | null
  endAt: number | null
  accumulatedMs: number
}

export interface AppSettings {
  theme: Theme
  defaultFocusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  breakIntervalMinutes: number
  remindersEnabled: boolean
  notificationEnabled: boolean
  reminderSound: boolean
  keepAwakeOnFocus: boolean
  autoStartCompanion: boolean
  preventSystemSleep: boolean
  companionToken: string
  developerWorkspaceEnabled: boolean
  workspaceAnimationsEnabled: boolean
  workspaceScene: DeveloperScene
  browserWakeLockEnabled: boolean
}
