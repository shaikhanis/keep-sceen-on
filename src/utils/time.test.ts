import { describe, expect, it } from 'vitest'
import { formatClock, formatDuration, getRemainingMs } from './time'

describe('timer time utilities', () => {
  it('derives remaining time from an absolute deadline', () => {
    expect(getRemainingMs(12_000, 10_000)).toBe(2_000)
    expect(getRemainingMs(9_000, 10_000)).toBe(0)
  })

  it('formats an elapsed duration as a stable clock', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(3_661)).toBe('61:01')
  })

  it('keeps short interrupted sessions visible in duration summaries', () => {
    expect(formatDuration(0)).toBe('0m')
    expect(formatDuration(37)).toBe('37s')
    expect(formatDuration(60)).toBe('1m')
  })
})
