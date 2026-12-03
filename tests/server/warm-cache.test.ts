import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWarmCache } from '#server/utils/warmCache'

describe('createWarmCache', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns cached value before TTL expires and null afterwards', () => {
    const cache = createWarmCache<string>(3000)
    expect(cache.get()).toBeNull()

    cache.set('v1')
    expect(cache.get()).toBe('v1')

    vi.advanceTimersByTime(2999)
    expect(cache.get()).toBe('v1')

    vi.advanceTimersByTime(2)
    expect(cache.get()).toBeNull()
  })

  it('clears cached value on invalidate', () => {
    const cache = createWarmCache<number>(15_000)
    cache.set(42)
    expect(cache.get()).toBe(42)
    cache.invalidate()
    expect(cache.get()).toBeNull()
  })
})
