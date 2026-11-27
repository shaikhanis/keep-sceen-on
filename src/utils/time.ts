export function getRemainingMs(endAt: number, now = Date.now()): number {
  return Math.max(0, endAt - now)
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  if (safe > 0 && safe < 60) return `${safe}s`
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`
  return `${minutes}m`
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export function startOfDay(timestamp: number): number {
  const date = new Date(timestamp)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

export function getDurationSeconds(timer: { plannedDuration: number; remainingMs: number }): number {
  return Math.max(0, timer.plannedDuration - Math.ceil(timer.remainingMs / 1000))
}
