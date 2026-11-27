import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  acquireBrowserWakeLock,
  browserWakeLockIsActive,
  isBrowserWakeLockSupported,
  releaseBrowserWakeLock,
} from './browserWakeLock'

afterEach(() => {
  vi.restoreAllMocks()
  vi.stubGlobal('navigator', {})
})

describe('browser Screen Wake Lock service', () => {
  it('reports unsupported browsers without claiming activation', async () => {
    vi.stubGlobal('navigator', {})
    expect(isBrowserWakeLockSupported()).toBe(false)
    await expect(acquireBrowserWakeLock()).rejects.toThrow('not supported')
  })

  it('acquires and releases a browser wake lock independently', async () => {
    const sentinel = {
      released: false,
      release: vi.fn(async function (this: { released: boolean }) {
        this.released = true
      }),
    }
    const request = vi.fn().mockResolvedValue(sentinel)
    vi.stubGlobal('navigator', { wakeLock: { request } })

    await acquireBrowserWakeLock()
    expect(request).toHaveBeenCalledWith('screen')
    expect(browserWakeLockIsActive()).toBe(true)

    await releaseBrowserWakeLock()
    expect(sentinel.release).toHaveBeenCalled()
    expect(browserWakeLockIsActive()).toBe(false)
  })
})
