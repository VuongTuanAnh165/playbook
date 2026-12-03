export interface WarmCache<T> {
  get: () => T | null
  set: (value: T) => void
  invalidate: () => void
}

export function createWarmCache<T>(ttlMs: number): WarmCache<T> {
  let cached: { value: T; expiresAt: number } | null = null

  return {
    get(): T | null {
      if (!cached) return null
      if (Date.now() >= cached.expiresAt) {
        cached = null
        return null
      }
      return cached.value
    },
    set(value: T): void {
      cached = {
        value,
        expiresAt: Date.now() + ttlMs,
      }
    },
    invalidate(): void {
      cached = null
    },
  }
}
