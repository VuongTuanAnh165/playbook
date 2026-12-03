import { describe, expect, it } from 'vitest'
import { createEmptyLineup, type SquadSnapshot } from '#shared/types/playbook'
import {
  countAssignedSlots,
  findAssignedSlot,
  getPlayerDisplayName,
  getPlayerInitials,
  getSlotBadgeClass,
  pickNewerSnapshot,
} from '~/utils/playerDisplay'

describe('playerDisplay helpers', () => {
  it('computes clean initials for single and multi-word Vietnamese names', () => {
    expect(getPlayerInitials('Nguyễn Lan Anh')).toBe('LA')
    expect(getPlayerInitials('Vy')).toBe('VY')
    expect(getPlayerInitials('  ')).toBe('?')
  })

  it('prefers nickname when present and otherwise shortens multi-word name', () => {
    expect(getPlayerDisplayName({ name: 'Nguyễn Lan Anh', nickname: 'Lan Bông' })).toBe('Lan Bông')
    expect(getPlayerDisplayName({ name: 'Nguyễn Lan Anh', nickname: '' })).toBe('Lan Anh')
    expect(getPlayerDisplayName({ name: 'Thư', nickname: '' })).toBe('Thư')
  })

  it('finds assigned slot and counts starters accurately', () => {
    const lineup = { ...createEmptyLineup(), GK: 'p1', CM: 'p2' }
    expect(findAssignedSlot(lineup, 'p2')).toBe('CM')
    expect(findAssignedSlot(lineup, 'p99')).toBeNull()
    expect(countAssignedSlots(lineup)).toBe(2)
  })

  it('prefers strictly higher version snapshot during reconciliation', () => {
    const older: SquadSnapshot = { version: 2, updatedAt: 't2', lineup: createEmptyLineup(), players: [] }
    const newer: SquadSnapshot = { version: 5, updatedAt: 't5', lineup: createEmptyLineup(), players: [] }
    expect(pickNewerSnapshot(older, newer)?.version).toBe(5)
    expect(pickNewerSnapshot(newer, older)?.version).toBe(5)
    expect(pickNewerSnapshot(null, older)?.version).toBe(2)
  })

  it('maps formation slots to role-based badge colors (GK amber, CB blue, MF green, ST red)', () => {
    expect(getSlotBadgeClass('GK')).toContain('bg-gk-amber')
    expect(getSlotBadgeClass('LCB')).toContain('bg-blue-600')
    expect(getSlotBadgeClass('RCB')).toContain('bg-blue-600')
    expect(getSlotBadgeClass('CM')).toContain('bg-turf-dark')
    expect(getSlotBadgeClass('LAM')).toContain('bg-turf-dark')
    expect(getSlotBadgeClass('RAM')).toContain('bg-turf-dark')
    expect(getSlotBadgeClass('ST')).toContain('bg-red-600')
  })
})
