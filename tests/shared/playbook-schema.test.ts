import { describe, expect, it } from 'vitest'
import {
  CreatePlayerSchema,
  LineupUpdateSchema,
  UpdatePlayerSchema,
  createEmptyLineup,
  createEmptyReserves,
} from '#shared/types/playbook'
import { FORMATION_2121, FORMATION_SLOTS } from '#shared/constants/formation'

describe('playbook shared schemas and formation constants', () => {
  it('defines all 7 fixed 2-1-2-1 slots with valid left-to-right coordinates', () => {
    expect(FORMATION_SLOTS).toEqual(['GK', 'LCB', 'RCB', 'CM', 'LAM', 'RAM', 'ST'])
    expect(FORMATION_2121).toHaveLength(7)
    const gk = FORMATION_2121.find((s) => s.slot === 'GK')!
    const st = FORMATION_2121.find((s) => s.slot === 'ST')!
    expect(gk.x).toBeLessThan(st.x)
    const lcb = FORMATION_2121.find((s) => s.slot === 'LCB')!
    const rcb = FORMATION_2121.find((s) => s.slot === 'RCB')!
    const cm = FORMATION_2121.find((s) => s.slot === 'CM')!
    const lam = FORMATION_2121.find((s) => s.slot === 'LAM')!
    const ram = FORMATION_2121.find((s) => s.slot === 'RAM')!
    expect(lcb.y).toBeLessThan(rcb.y)
    expect(cm.x).toBeLessThan(ram.x)
    expect(ram.x).toBeLessThan(lam.x)
    expect(lam.x).toBeLessThan(st.x)
  })

  it('rejects unsafe or oversized avatars and validates jersey range', () => {
    const base = {
      name: 'Lan Anh',
      number: 10,
      preferredPosition: 'CM' as const,
      dominantFoot: 'right' as const,
      strengths: ['Giữ nhịp'],
      bio: 'Chuyền thoáng',
    }
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'javascript:alert(1)' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'http://example.com/a.jpg' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'data:image/svg+xml;base64,PHN2Zz4=' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'data:image/webp;base64,' + 'a'.repeat(48001) }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, number: 0, avatar: '' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, number: 100, avatar: '' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'data:image/webp;base64,UklGRg==' }).success).toBe(true)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'https://cdn.example.com/a.webp' }).success).toBe(true)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: '' }).success).toBe(true)
  })

  it('rejects duplicate player assignments across lineup slots', () => {
    const dup = { ...createEmptyLineup(), GK: 'p1', ST: 'p1' }
    expect(LineupUpdateSchema.safeParse({ slots: dup }).success).toBe(false)
    const valid = { ...createEmptyLineup(), GK: 'p1', ST: 'p2' }
    expect(LineupUpdateSchema.safeParse({ slots: valid }).success).toBe(true)

    const dupReserve = { ...createEmptyReserves(), CM: ['p1'] }
    expect(LineupUpdateSchema.safeParse({ slots: valid, reserves: dupReserve }).success).toBe(false)
    const validReserve = { ...createEmptyReserves(), CM: ['p3', 'p4'] }
    expect(LineupUpdateSchema.safeParse({ slots: valid, reserves: validReserve }).success).toBe(true)
  })

  it('does not inject default values on partial UpdatePlayerSchema patches', () => {
    const parsed = UpdatePlayerSchema.parse({ number: 11 })
    expect(parsed).toEqual({ number: 11 })
  })
})
