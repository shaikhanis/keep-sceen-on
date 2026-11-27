import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AppSettings, DeveloperTask, DevspaceSceneId, SessionRecord, SessionType, TimerState } from '../types'
import { getDurationSeconds } from '../utils/time'

const initialTimer: TimerState = {
  status: 'idle',
  type: 'focus',
  plannedDuration: 25 * 60,
  remainingMs: 25 * 60 * 1000,
  startedAt: null,
  endAt: null,
  accumulatedMs: 0,
}

const initialSettings: AppSettings = {
  theme: 'dark',
  defaultFocusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  breakIntervalMinutes: 25,
  remindersEnabled: true,
  notificationEnabled: false,
  reminderSound: false,
  keepAwakeOnFocus: false,
  autoStartCompanion: false,
  preventSystemSleep: false,
  companionToken: '',
  developerWorkspaceEnabled: true,
  workspaceAnimationsEnabled: true,
  workspaceScene: 'flow',
  browserWakeLockEnabled: true,
}

interface AppState {
  sessions: SessionRecord[]
  timer: TimerState
  settings: AppSettings
  integrationMessage: string
  developerTasks: DeveloperTask[]
  devspaceScene: DevspaceSceneId
  devspaceAutoMode: boolean
  devspacePaused: boolean
  devspaceRandomizeDuration: boolean
  devspaceDurationSeconds: number
  devspaceDeadline: number | null
  devspacePausedRemainingMs: number | null
  devspaceActiveFiles: Partial<Record<DevspaceSceneId, string>>
  devspaceFileContents: Record<string, string>
  setIntegrationMessage: (message: string) => void
  startTimer: (type: SessionType, durationSeconds: number) => void
  pauseTimer: () => void
  resumeTimer: () => void
  resetTimer: () => void
  stopTimer: (status?: SessionRecord['status']) => void
  syncTimer: (now?: number) => void
  addSession: (session: SessionRecord) => void
  deleteSession: (id: string) => void
  updateSettings: (settings: Partial<AppSettings>) => void
  addDeveloperTask: (title: string) => void
  toggleDeveloperTask: (id: string) => void
  deleteDeveloperTask: (id: string) => void
  clearDeveloperTasks: () => void
  initializeDevspace: (now?: number) => void
  selectDevspaceScene: (scene: DevspaceSceneId, now?: number) => void
  advanceDevspaceScene: (now?: number) => void
  previousDevspaceScene: (now?: number) => void
  setDevspaceAutoMode: (enabled: boolean, now?: number) => void
  pauseDevspace: (now?: number) => void
  resumeDevspace: (now?: number) => void
  setDevspaceRandomizeDuration: (enabled: boolean, now?: number) => void
  setDevspaceDurationSeconds: (seconds: number, now?: number) => void
  setDevspaceActiveFile: (scene: DevspaceSceneId, path: string) => void
  updateDevspaceFile: (key: string, contents: string) => void
  resetDevspaceFiles: () => void
  clearData: () => void
}

const devspaceScenes: DevspaceSceneId[] = ['react', 'javascript', 'html-css', 'api', 'git', 'debugging']
const randomSceneDuration = () => Math.floor(Math.random() * 31) + 90

function nextScene(scene: DevspaceSceneId): DevspaceSceneId {
  return devspaceScenes[(devspaceScenes.indexOf(scene) + 1) % devspaceScenes.length]
}

function previousScene(scene: DevspaceSceneId): DevspaceSceneId {
  return devspaceScenes[(devspaceScenes.indexOf(scene) + devspaceScenes.length - 1) % devspaceScenes.length]
}

function nextSceneDeadline(state: Pick<AppState, 'devspaceRandomizeDuration' | 'devspaceDurationSeconds'>, now: number): number {
  const duration = state.devspaceRandomizeDuration ? randomSceneDuration() : state.devspaceDurationSeconds
  return now + duration * 1000
}

function finishTimer(timer: TimerState, status: SessionRecord['status']): SessionRecord | null {
  if (!timer.startedAt) return null
  const remainingMs = timer.status === 'running' && timer.endAt ? Math.max(0, timer.endAt - Date.now()) : timer.remainingMs
  const elapsedSeconds = getDurationSeconds({ ...timer, remainingMs })
  if (elapsedSeconds < 1) return null
  return {
    id: crypto.randomUUID(),
    startedAt: timer.startedAt,
    endedAt: Date.now(),
    plannedDuration: timer.plannedDuration,
    duration: elapsedSeconds,
    status,
    type: timer.type,
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      sessions: [],
      timer: initialTimer,
      settings: initialSettings,
      integrationMessage: '',
      developerTasks: [],
      devspaceScene: 'react',
      devspaceAutoMode: true,
      devspacePaused: false,
      devspaceRandomizeDuration: true,
      devspaceDurationSeconds: 105,
      devspaceDeadline: null,
      devspacePausedRemainingMs: null,
      devspaceActiveFiles: {},
      devspaceFileContents: {},
      setIntegrationMessage: (integrationMessage) => set({ integrationMessage }),
      startTimer: (type, durationSeconds) => {
        const plannedDuration = Math.max(60, Math.floor(durationSeconds))
        const duration = plannedDuration * 1000
        set({
          timer: {
            status: 'running',
            type,
            plannedDuration,
            remainingMs: duration,
            startedAt: Date.now(),
            endAt: Date.now() + duration,
            accumulatedMs: 0,
          },
        })
      },
      pauseTimer: () => {
        const { timer } = get()
        if (timer.status !== 'running' || !timer.endAt) return
        const remainingMs = Math.max(0, timer.endAt - Date.now())
        set({ timer: { ...timer, status: 'paused', remainingMs, endAt: null, accumulatedMs: timer.plannedDuration - remainingMs } })
      },
      resumeTimer: () => {
        const { timer } = get()
        if (timer.status !== 'paused') return
        set({ timer: { ...timer, status: 'running', endAt: Date.now() + timer.remainingMs } })
      },
      resetTimer: () => {
        const { timer } = get()
        const startedAt = timer.startedAt
        if (startedAt) {
          const record = finishTimer(timer, 'stopped')
          set((state) => ({ sessions: record ? [record, ...state.sessions] : state.sessions }))
        }
        set({ timer: initialTimer })
      },
      stopTimer: (status = 'stopped') => {
        const { timer } = get()
        const record = finishTimer(timer, status)
        set((state) => ({
          sessions: record ? [record, ...state.sessions] : state.sessions,
          timer: initialTimer,
        }))
      },
      syncTimer: (now = Date.now()) => {
        const { timer } = get()
        if (timer.status !== 'running' || !timer.endAt) return
        const remainingMs = Math.max(0, timer.endAt - now)
        if (remainingMs === 0) {
          const record = finishTimer({ ...timer, remainingMs: 0 }, 'completed')
          set((state) => ({
            sessions: record ? [record, ...state.sessions] : state.sessions,
            timer: initialTimer,
          }))
          return
        }
        set({ timer: { ...timer, remainingMs } })
      },
      addSession: (session) => set((state) => ({ sessions: [session, ...state.sessions] })),
      deleteSession: (id) => set((state) => ({ sessions: state.sessions.filter((session) => session.id !== id) })),
      updateSettings: (settings) => set((state) => ({ settings: { ...state.settings, ...settings } })),
      addDeveloperTask: (title) => {
        const cleanTitle = title.trim()
        if (!cleanTitle) return
        set((state) => ({
          developerTasks: [
            { id: crypto.randomUUID(), title: cleanTitle, completed: false, createdAt: Date.now() },
            ...state.developerTasks,
          ],
        }))
      },
      toggleDeveloperTask: (id) => set((state) => ({
        developerTasks: state.developerTasks.map((task) => task.id === id ? { ...task, completed: !task.completed } : task),
      })),
      deleteDeveloperTask: (id) => set((state) => ({
        developerTasks: state.developerTasks.filter((task) => task.id !== id),
      })),
      clearDeveloperTasks: () => set((state) => ({
        developerTasks: state.developerTasks.filter((task) => !task.completed),
      })),
      initializeDevspace: (now = Date.now()) => set((state) => {
        if (!state.devspaceAutoMode || state.devspacePaused || state.devspaceDeadline) return state
        return { devspaceDeadline: nextSceneDeadline(state, now) }
      }),
      selectDevspaceScene: (scene, now = Date.now()) => set((state) => ({
        devspaceScene: scene,
        devspaceDeadline: state.devspaceAutoMode && !state.devspacePaused ? nextSceneDeadline(state, now) : null,
        devspacePausedRemainingMs: state.devspaceAutoMode && state.devspacePaused
          ? (state.devspaceRandomizeDuration ? randomSceneDuration() : state.devspaceDurationSeconds) * 1000
          : null,
      })),
      advanceDevspaceScene: (now = Date.now()) => set((state) => {
        if (!state.devspaceAutoMode || state.devspacePaused || !state.devspaceDeadline || now < state.devspaceDeadline) return state
        return {
          devspaceScene: nextScene(state.devspaceScene),
          devspaceDeadline: nextSceneDeadline(state, now),
          devspacePausedRemainingMs: null,
        }
      }),
      previousDevspaceScene: (now = Date.now()) => set((state) => ({
        devspaceScene: previousScene(state.devspaceScene),
        devspaceDeadline: state.devspaceAutoMode && !state.devspacePaused ? nextSceneDeadline(state, now) : null,
        devspacePausedRemainingMs: state.devspaceAutoMode && state.devspacePaused
          ? (state.devspaceRandomizeDuration ? randomSceneDuration() : state.devspaceDurationSeconds) * 1000
          : null,
      })),
      setDevspaceAutoMode: (enabled, now = Date.now()) => set((state) => ({
        devspaceAutoMode: enabled,
        devspacePaused: false,
        devspaceDeadline: enabled ? nextSceneDeadline(state, now) : null,
        devspacePausedRemainingMs: null,
      })),
      pauseDevspace: (now = Date.now()) => set((state) => {
        if (!state.devspaceAutoMode || state.devspacePaused) return state
        return {
          devspacePaused: true,
          devspacePausedRemainingMs: state.devspaceDeadline ? Math.max(0, state.devspaceDeadline - now) : state.devspaceDurationSeconds * 1000,
          devspaceDeadline: null,
        }
      }),
      resumeDevspace: (now = Date.now()) => set((state) => {
        if (!state.devspaceAutoMode || !state.devspacePaused) return state
        return {
          devspacePaused: false,
          devspaceDeadline: now + (state.devspacePausedRemainingMs ?? state.devspaceDurationSeconds * 1000),
          devspacePausedRemainingMs: null,
        }
      }),
      setDevspaceRandomizeDuration: (enabled, now = Date.now()) => set((state) => ({
        devspaceRandomizeDuration: enabled,
        devspaceDeadline: state.devspaceAutoMode && !state.devspacePaused ? nextSceneDeadline({ ...state, devspaceRandomizeDuration: enabled }, now) : state.devspaceDeadline,
        devspacePausedRemainingMs: state.devspacePaused
          ? (enabled ? randomSceneDuration() : state.devspaceDurationSeconds) * 1000
          : state.devspacePausedRemainingMs,
      })),
      setDevspaceDurationSeconds: (seconds, now = Date.now()) => set((state) => {
        const duration = Math.max(90, Math.min(120, Math.round(seconds)))
        return {
          devspaceDurationSeconds: duration,
          devspaceDeadline: state.devspaceAutoMode && !state.devspacePaused && !state.devspaceRandomizeDuration ? now + duration * 1000 : state.devspaceDeadline,
          devspacePausedRemainingMs: state.devspacePaused && !state.devspaceRandomizeDuration ? duration * 1000 : state.devspacePausedRemainingMs,
        }
      }),
      setDevspaceActiveFile: (scene, path) => set((state) => ({
        devspaceActiveFiles: { ...state.devspaceActiveFiles, [scene]: path },
      })),
      updateDevspaceFile: (key, contents) => set((state) => ({
        devspaceFileContents: { ...state.devspaceFileContents, [key]: contents },
      })),
      resetDevspaceFiles: () => set({ devspaceFileContents: {} }),
      clearData: () => set({
        sessions: [],
        timer: initialTimer,
        settings: initialSettings,
        integrationMessage: '',
        developerTasks: [],
        devspaceScene: 'react',
        devspaceAutoMode: true,
        devspacePaused: false,
        devspaceRandomizeDuration: true,
        devspaceDurationSeconds: 105,
        devspaceDeadline: null,
        devspacePausedRemainingMs: null,
        devspaceActiveFiles: {},
        devspaceFileContents: {},
      }),
    }),
    {
      name: 'focusflow-data-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sessions: state.sessions,
        timer: state.timer,
        settings: state.settings,
        developerTasks: state.developerTasks,
        devspaceScene: state.devspaceScene,
        devspaceAutoMode: state.devspaceAutoMode,
        devspacePaused: state.devspacePaused,
        devspaceRandomizeDuration: state.devspaceRandomizeDuration,
        devspaceDurationSeconds: state.devspaceDurationSeconds,
        devspaceDeadline: state.devspaceDeadline,
        devspacePausedRemainingMs: state.devspacePausedRemainingMs,
        devspaceActiveFiles: state.devspaceActiveFiles,
        devspaceFileContents: state.devspaceFileContents,
      }),
    },
  ),
)

export { initialSettings, initialTimer }
