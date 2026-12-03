import type { H3Event } from 'h3'
import { getRequestIP } from 'h3'
import { verifyAdminSecret } from './adminAuth'
import { throwApiError } from './httpError'

export interface WriteLimiterOptions {
  /** Max writes allowed per IP within windowMs (default: 2) */
  perIpMax?: number
  /** Cooldown window in ms per IP (default: 2 hours) */
  windowMs?: number
  /** Global max non-admin writes per hour (default: 40) */
  globalHourlyMax?: number
  /** Global max non-admin writes per 24h day (default: 150) */
  globalDailyMax?: number
  /** Clock source for deterministic testing */
  now?: () => number
}

interface CounterWindow {
  timestamps: number[]
}

const ONE_HOUR_MS = 60 * 60 * 1000
const ONE_DAY_MS = 24 * ONE_HOUR_MS
const DEFAULT_WINDOW_MS = 2 * ONE_HOUR_MS

export function formatWaitDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0 && minutes > 0) return `${hours} giờ ${minutes} phút`
  if (hours > 0) return `${hours} giờ`
  return `${minutes} phút`
}

export function createWriteLimiter(options: WriteLimiterOptions = {}) {
  const perIpMax = options.perIpMax ?? 2
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS
  const globalHourlyMax = options.globalHourlyMax ?? 40
  const globalDailyMax = options.globalDailyMax ?? 150
  const nowFn = options.now ?? (() => Date.now())

  const ipWindows = new Map<string, CounterWindow>()
  let globalTimestamps: number[] = []

  function pruneStaleIps(now: number): void {
    if (ipWindows.size <= 500) return
    for (const [key, entry] of ipWindows.entries()) {
      const fresh = entry.timestamps.filter((ts) => now - ts < windowMs)
      if (fresh.length === 0) {
        ipWindows.delete(key)
      } else {
        entry.timestamps = fresh
      }
    }
  }

  function consume(clientIp: string, label = 'chỉnh sửa'): void {
    const now = nowFn()
    const key = clientIp.trim() || 'unknown'

    // 1. Global circuit breaker against distributed spam / Firebase quota exhaustion
    globalTimestamps = globalTimestamps.filter((ts) => now - ts < ONE_DAY_MS)
    const hourlyCount = globalTimestamps.filter((ts) => now - ts < ONE_HOUR_MS).length
    if (hourlyCount >= globalHourlyMax || globalTimestamps.length >= globalDailyMax) {
      throwApiError(
        429,
        'GLOBAL_WRITE_CAP',
        'Hệ thống đang tạm giới hạn chỉnh sửa công khai để bảo vệ dữ liệu đội bóng. Vui lòng thử lại sau hoặc dùng chế độ Admin.',
      )
    }

    // 2. Per-IP cooldown window
    pruneStaleIps(now)
    const entry = ipWindows.get(key) ?? { timestamps: [] }
    entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs)

    if (entry.timestamps.length >= perIpMax) {
      const oldest = entry.timestamps[0]!
      const waitMs = Math.max(1000, windowMs - (now - oldest))
      throwApiError(
        429,
        'RATE_LIMITED',
        `Bạn đã dùng hết lượt ${label} (tối đa ${perIpMax} lần / ${formatWaitDuration(windowMs)}). Vui lòng thử lại sau ${formatWaitDuration(waitMs)} hoặc mở khóa Admin.`,
        { retryAfterSeconds: Math.ceil(waitMs / 1000) },
      )
    }

    entry.timestamps.push(now)
    ipWindows.set(key, entry)
    globalTimestamps.push(now)
  }

  return { consume }
}

export type WriteLimiter = ReturnType<typeof createWriteLimiter>

let sharedSquadWriteLimiter: WriteLimiter | null = null
let sharedAiWriteLimiter: WriteLimiter | null = null

export function getSharedSquadWriteLimiter(): WriteLimiter {
  if (!sharedSquadWriteLimiter) {
    sharedSquadWriteLimiter = createWriteLimiter({
      perIpMax: 2,
      windowMs: DEFAULT_WINDOW_MS,
      globalHourlyMax: 40,
      globalDailyMax: 150,
    })
  }
  return sharedSquadWriteLimiter
}

export function getSharedAiWriteLimiter(): WriteLimiter {
  if (!sharedAiWriteLimiter) {
    sharedAiWriteLimiter = createWriteLimiter({
      perIpMax: 3,
      windowMs: DEFAULT_WINDOW_MS,
      globalHourlyMax: 30,
      globalDailyMax: 120,
    })
  }
  return sharedAiWriteLimiter
}

export function getClientIp(event: H3Event): string {
  return getRequestIP(event, { xForwardedFor: true }) || 'unknown'
}

/**
 * Checks whether a request is an authenticated Admin.
 * - Valid `x-admin-key` => returns `true` (bypasses rate limits).
 * - Empty `x-admin-key` => returns `false` (public user, subject to rate limits).
 * - Non-empty invalid `x-admin-key` => throws 401/503 so typos fail loudly.
 */
export function resolveIsAdmin(
  adminHeader: string | undefined,
  expectedAdminSecret: string | undefined,
): boolean {
  if (!adminHeader?.trim()) return false
  const result = verifyAdminSecret(adminHeader, expectedAdminSecret)
  if (result.reason === 'unconfigured') {
    throwApiError(503, 'ADMIN_UNCONFIGURED', 'Chế độ quản trị chưa được cấu hình trên máy chủ.')
  }
  if (!result.valid) {
    throwApiError(401, 'ADMIN_UNAUTHORIZED', 'Mã quản trị không chính xác.')
  }
  return true
}
