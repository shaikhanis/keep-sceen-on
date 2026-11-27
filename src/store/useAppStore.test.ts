import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from './useAppStore'

describe('FocusFlow session store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-16T10:00:00.000Z'))
  })

  it('persists active timers and completes them from their absolute deadline', () => {
    useAppStore.getState().startTimer('focus', 60)
    const persisted = JSON.parse(localStorage.getItem('focusflow-data-v1') ?? '{}')
    expect(persisted.state.timer.status).toBe('running')

    vi.advanceTimersByTime(60_000)
    useAppStore.getState().syncTimer()

    const state = useAppStore.getState()
    expect(state.timer.status).toBe('idle')
    expect(state.sessions).toHaveLength(1)
    expect(state.sessions[0]).toMatchObject({ status: 'completed', type: 'focus', duration: 60 })
  })

  it('rehydrates an in-progress session from local storage after a reload', async () => {
    useAppStore.getState().startTimer('focus', 90)
    const savedState = localStorage.getItem('focusflow-data-v1')
    useAppStore.getState().clearData()
    localStorage.setItem('focusflow-data-v1', savedState ?? '')

    await useAppStore.persist.rehydrate()

    expect(useAppStore.getState().timer.status).toBe('running')
    expect(useAppStore.getState().timer.plannedDuration).toBe(90)
    expect(useAppStore.getState().timer.endAt).toBeGreaterThan(Date.now())
  })

  it('preserves timer time when paused and stores interrupted work as stopped', () => {
    useAppStore.getState().startTimer('focus', 120)
    vi.advanceTimersByTime(30_000)
    useAppStore.getState().pauseTimer()
    expect(useAppStore.getState().timer.remainingMs).toBe(90_000)

    vi.advanceTimersByTime(120_000)
    useAppStore.getState().resumeTimer()
    useAppStore.getState().syncTimer()
    expect(useAppStore.getState().timer.remainingMs).toBe(90_000)

    vi.advanceTimersByTime(10_000)
    useAppStore.getState().stopTimer()
    expect(useAppStore.getState().sessions[0]).toMatchObject({ status: 'stopped', duration: 40 })
  })

  it('clears sessions, active timer, and saved preferences', () => {
    useAppStore.getState().updateSettings({ defaultFocusMinutes: 45 })
    useAppStore.getState().startTimer('focus', 60)
    useAppStore.getState().selectDevspaceScene('api')
    useAppStore.getState().updateDevspaceFile('api/src/routes/notes.ts', 'unsaved sample edit')
    expect(JSON.parse(localStorage.getItem('focusflow-data-v1') ?? '{}').state.devspaceFileContents).toMatchObject({
      'api/src/routes/notes.ts': 'unsaved sample edit',
    })
    useAppStore.getState().clearData()
    expect(useAppStore.getState().timer.status).toBe('idle')
    expect(useAppStore.getState().sessions).toHaveLength(0)
    expect(useAppStore.getState().settings.defaultFocusMinutes).toBe(25)
    expect(useAppStore.getState().devspaceScene).toBe('react')
    expect(useAppStore.getState().devspaceFileContents).toEqual({})
  })

  it('manages developer workspace tasks independently', () => {
    useAppStore.getState().addDeveloperTask('  Fix failing focus test  ')
    useAppStore.getState().addDeveloperTask('Review pull request')
    const tasks = useAppStore.getState().developerTasks
    expect(tasks).toHaveLength(2)
    expect(tasks[0].title).toBe('Review pull request')
    useAppStore.getState().toggleDeveloperTask(tasks[0].id)
    useAppStore.getState().clearDeveloperTasks()
    expect(useAppStore.getState().developerTasks).toEqual([expect.objectContaining({ title: 'Fix failing focus test' })])
  })

  it('advances scenes on their absolute deadline and persists workspace settings', () => {
    const now = Date.now()
    useAppStore.getState().selectDevspaceScene('react', now)
    useAppStore.getState().setDevspaceRandomizeDuration(false, now)
    useAppStore.getState().setDevspaceDurationSeconds(90, now)
    useAppStore.getState().setDevspaceAutoMode(true, now)
    const deadline = useAppStore.getState().devspaceDeadline

    expect(deadline).toBe(now + 90_000)
    useAppStore.getState().advanceDevspaceScene(deadline! - 1)
    expect(useAppStore.getState().devspaceScene).toBe('react')
    useAppStore.getState().advanceDevspaceScene(deadline!)
    expect(useAppStore.getState().devspaceScene).toBe('javascript')
    expect(JSON.parse(localStorage.getItem('focusflow-data-v1') ?? '{}').state).toMatchObject({
      devspaceScene: 'javascript',
      devspaceAutoMode: true,
      devspaceRandomizeDuration: false,
      devspaceDurationSeconds: 90,
    })
  })

  it('pauses and resumes automatic scene switching without losing remaining time', () => {
    const now = Date.now()
    useAppStore.getState().selectDevspaceScene('react', now)
    useAppStore.getState().setDevspaceRandomizeDuration(false, now)
    useAppStore.getState().setDevspaceDurationSeconds(90, now)
    useAppStore.getState().setDevspaceAutoMode(true, now)
    useAppStore.getState().pauseDevspace(now + 30_000)
    expect(useAppStore.getState().devspacePausedRemainingMs).toBe(60_000)

    useAppStore.getState().advanceDevspaceScene(now + 120_000)
    expect(useAppStore.getState().devspaceScene).toBe('react')
    useAppStore.getState().resumeDevspace(now + 120_000)
    expect(useAppStore.getState().devspaceDeadline).toBe(now + 180_000)
  })
})
