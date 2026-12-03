import { describe, expect, it } from 'vitest'
import { FORMATION_SLOTS } from '#shared/constants/formation'
import { ACTIVITY_ZONES, TACTIC_CATALOG } from '#shared/tactics/zones'

describe('tactical activity zones & catalog', () => {
  it('defines bounded role-colored activity zones for all 7 formation slots', () => {
    for (const slot of FORMATION_SLOTS) {
      const zone = ACTIVITY_ZONES[slot]
      expect(zone).toBeDefined()
      expect(zone.cx).toBeGreaterThanOrEqual(0)
      expect(zone.cx).toBeLessThanOrEqual(100)
      expect(zone.cy).toBeGreaterThanOrEqual(0)
      expect(zone.cy).toBeLessThanOrEqual(100)
      expect(zone.rx).toBeGreaterThan(0)
      expect(zone.ry).toBeGreaterThan(0)
      expect(zone.summary.length).toBeGreaterThan(10)
      expect(zone.tips.length).toBeGreaterThan(10)
    }

    expect(ACTIVITY_ZONES.GK.color).toBe('#d97706')
    expect(ACTIVITY_ZONES.LCB.color).toBe('#2563eb')
    expect(ACTIVITY_ZONES.RCB.color).toBe('#2563eb')
    expect(ACTIVITY_ZONES.CM.color).toBe('#16a34a')
    expect(ACTIVITY_ZONES.LAM.color).toBe('#16a34a')
    expect(ACTIVITY_ZONES.RAM.color).toBe('#16a34a')
    expect(ACTIVITY_ZONES.ST.color).toBe('#dc2626')
  })

  it('includes all 9 core & recommended tactical modes in catalog', () => {
    expect(TACTIC_CATALOG.map((t) => t.id)).toEqual([
      'activity-zones',
      'attack-buildup',
      'attack-throwin',
      'attack-corner',
      'defense-open',
      'defense-corner',
      'defense-throwin',
      'counter-attack',
      'goal-kick',
    ])
  })
})
