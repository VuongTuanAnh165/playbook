import { describe, expect, it } from 'vitest'
import { createWriteLimiter, formatWaitDuration, resolveIsAdmin } from '#server/utils/rateLimiter'

describe('write rate limiter & Firebase quota guard', () => {
  it('enforces per-IP cooldown after allowed burst and recovers after window expires', () => {
    let clock = 1_000_000
    const limiter = createWriteLimiter({
      perIpMax: 2,
      windowMs: 2 * 60 * 60 * 1000,
      globalHourlyMax: 40,
      globalDailyMax: 150,
      now: () => clock,
    })

    limiter.consume('1.2.3.4', 'thêm/sửa cầu thủ')
    limiter.consume('1.2.3.4', 'thêm/sửa cầu thủ')

    expect(() => limiter.consume('1.2.3.4', 'thêm/sửa cầu thủ')).toThrowError(/tối đa 2 lần/i)

    // Another IP is still allowed independently
    limiter.consume('5.6.7.8', 'thêm/sửa cầu thủ')

    // Advance clock past 2-hour cooldown
    clock += 2 * 60 * 60 * 1000 + 1000
    expect(() => limiter.consume('1.2.3.4', 'thêm/sửa cầu thủ')).not.toThrow()
  })

  it('triggers global circuit breaker across many IPs to protect Firebase quota', () => {
    const clock = 1_000_000
    const limiter = createWriteLimiter({
      perIpMax: 2,
      windowMs: 2 * 60 * 60 * 1000,
      globalHourlyMax: 3,
      globalDailyMax: 5,
      now: () => clock,
    })

    limiter.consume('10.0.0.1')
    limiter.consume('10.0.0.2')
    limiter.consume('10.0.0.3')

    expect(() => limiter.consume('10.0.0.4')).toThrowError(/bảo vệ dữ liệu đội bóng/i)
  })

  it('resolves admin bypass cleanly and formats Vietnamese wait durations', () => {
    expect(resolveIsAdmin(undefined, 'secret')).toBe(false)
    expect(resolveIsAdmin('', 'secret')).toBe(false)
    expect(resolveIsAdmin('secret', 'secret')).toBe(true)
    expect(() => resolveIsAdmin('wrong', 'secret')).toThrowError()
    expect(() => resolveIsAdmin('secret', '')).toThrowError()

    expect(formatWaitDuration(90 * 60_000)).toBe('1 giờ 30 phút')
    expect(formatWaitDuration(120 * 60_000)).toBe('2 giờ')
    expect(formatWaitDuration(15 * 60_000)).toBe('15 phút')
  })
})
