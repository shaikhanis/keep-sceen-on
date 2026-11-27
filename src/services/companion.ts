const companionUrl = 'http://127.0.0.1:47621'

export interface CompanionStatus {
  active: boolean
  expiresAt: number | null
  systemSleepPrevented: boolean
  autoStartEnabled: boolean
}

export class CompanionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CompanionError'
  }
}

async function request(path: string, token?: string, body?: unknown): Promise<Response> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 2500)
  try {
    return await fetch(`${companionUrl}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      mode: 'cors',
      cache: 'no-store',
    })
  } catch (error) {
    const message = error instanceof DOMException && error.name === 'AbortError'
      ? 'The Windows companion did not respond in time.'
      : 'The Windows companion is unavailable. Start the FocusFlow companion on this PC.'
    throw new CompanionError(message)
  } finally {
    window.clearTimeout(timeout)
  }
}

export async function getCompanionStatus(): Promise<CompanionStatus> {
  const response = await request('/api/status')
  if (!response.ok) throw new CompanionError(`Companion status request failed (${response.status}).`)
  return response.json() as Promise<CompanionStatus>
}

export async function setKeepAwake(enabled: boolean, token: string, preventSystemSleep: boolean, durationSeconds?: number): Promise<void> {
  if (!token.trim()) throw new CompanionError('Add your companion access token in Settings before connecting.')
  const response = await request('/api/keep-awake', token, { enabled, preventSystemSleep, durationSeconds })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null
    throw new CompanionError(body?.error ?? `Keep Awake request failed (${response.status}).`)
  }
}

export async function setCompanionAutoStart(enabled: boolean, token: string): Promise<void> {
  if (!token.trim()) throw new CompanionError('Add your companion access token in Settings before connecting.')
  const response = await request('/api/preferences', token, { autoStart: enabled })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null
    throw new CompanionError(body?.error ?? `Companion preference request failed (${response.status}).`)
  }
}
