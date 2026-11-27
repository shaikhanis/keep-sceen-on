import { afterEach, describe, expect, it, vi } from 'vitest'
import { CompanionError, getCompanionStatus, setKeepAwake } from './companion'

afterEach(() => vi.unstubAllGlobals())

describe('Windows companion service', () => {
  it('reports an unavailable companion instead of claiming power control worked', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('connection refused')))
    await expect(getCompanionStatus()).rejects.toThrow('The Windows companion is unavailable')
  })

  it('requires a token before sending a power request', async () => {
    await expect(setKeepAwake(true, '', false)).rejects.toBeInstanceOf(CompanionError)
  })

  it('sends authenticated loopback control requests', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    await setKeepAwake(true, 'local-secret', false, 1500)
    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:47621/api/keep-awake',
      expect.objectContaining({
        method: 'POST',
        mode: 'cors',
        headers: expect.objectContaining({ Authorization: 'Bearer local-secret' }),
        body: JSON.stringify({ enabled: true, preventSystemSleep: false, durationSeconds: 1500 }),
      }),
    )
  })
})
