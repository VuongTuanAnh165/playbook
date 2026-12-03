import { describe, expect, it } from 'vitest'
import { FORMATION_SLOTS } from '#shared/constants/formation'
import {
  defaultFormationPoints,
  generateTacticSequence,
  mirrorPlayersForRightSide,
  mirrorPointY,
} from '#shared/tactics/scenarios'

function makeSeqRng(values: number[]): () => number {
  let idx = 0
  return () => {
    const val = values[idx % values.length] ?? 0
    idx++
    return val
  }
}

describe('tactical scenario generator', () => {
  it('mirrors Y coordinates and L/R slots symmetrically around midline y=50', () => {
    expect(mirrorPointY({ x: 30, y: 20 })).toEqual({ x: 30, y: 80 })
    const base = defaultFormationPoints()
    const mirrored = mirrorPlayersForRightSide({
      ...base,
      LCB: { x: 40, y: 6 },
      RCB: { x: 40, y: 54 },
    })
    expect(mirrored.RCB).toEqual({ x: 40, y: 94 })
    expect(mirrored.LCB).toEqual({ x: 40, y: 46 })
  })

  it('attack-buildup shortcuts GK -> CM -> ST when GK passes directly to CM', () => {
    const seq = generateTacticSequence({ id: 'attack-buildup' }, makeSeqRng([0.9]))
    const holders = seq.steps.map((s) => s.ballHolder)
    expect(holders).toEqual(['GK', 'CM', 'ST', 'GOAL'])
    expect(seq.steps.at(-1)?.isGoal).toBe(true)
  })

  it('attack-buildup flows GK -> LCB -> LAM -> ST -> GOAL on flank branch', () => {
    const seq = generateTacticSequence({ id: 'attack-buildup' }, makeSeqRng([0.1, 0.45]))
    const holders = seq.steps.map((s) => s.ballHolder)
    expect(holders).toEqual(['GK', 'LCB', 'LAM', 'ST', 'GOAL'])
    expect(seq.steps.at(-1)?.isGoal).toBe(true)
  })

  it('attack-throwin implements all 3 touchline zones with Phương án A shifting', () => {
    const base = defaultFormationPoints()

    // Own-half left: LCB at left wing, RCB/CM/RAM shift toward left (smaller y)
    const ownLeft = generateTacticSequence(
      { id: 'attack-throwin', side: 'left', throwInZone: 'own-half' },
      makeSeqRng([0.0]), // picks CM
    )
    expect(ownLeft.steps[0]?.ballHolder).toBe('LCB')
    expect(ownLeft.steps[0]!.players.LCB.y).toBeLessThanOrEqual(8)
    expect(ownLeft.steps[0]!.players.RCB.y).toBeLessThan(base.RCB.y)
    expect(ownLeft.steps[0]!.players.CM.y).toBeLessThan(base.CM.y)
    expect(ownLeft.steps[0]!.players.RAM.y).toBeLessThan(base.RAM.y)
    expect(ownLeft.steps.at(-1)?.isGoal).toBe(true)

    // Even at high rng, own-half throw-in goes through RAM (never directly to ST)
    const ownLeftHigh = generateTacticSequence(
      { id: 'attack-throwin', side: 'left', throwInZone: 'own-half' },
      makeSeqRng([0.99]),
    )
    expect(ownLeftHigh.steps.map((s) => s.ballHolder)).toEqual(['LCB', 'RAM', 'ST', 'GOAL'])

    // Opp-mid right: RAM at right wing, LCB/CM/LAM shift toward right (larger y)
    const midRight = generateTacticSequence(
      { id: 'attack-throwin', side: 'right', throwInZone: 'opp-mid' },
      makeSeqRng([0.0]), // picks LAM -> ST -> Goal
    )
    expect(midRight.steps[0]?.ballHolder).toBe('RAM')
    expect(midRight.steps[0]!.players.RAM.y).toBeGreaterThanOrEqual(92)
    expect(midRight.steps[0]!.players.LCB.y).toBeGreaterThan(base.LCB.y)
    expect(midRight.steps[0]!.players.CM.y).toBeGreaterThan(base.CM.y)
    expect(midRight.steps[0]!.players.LAM.y).toBeGreaterThan(base.LAM.y)
    expect(midRight.steps.map((s) => s.ballHolder)).toEqual(['RAM', 'LAM', 'ST', 'GOAL'])

    // Opp-final left: ST at deep left wing -> LAM/RAM/CM scores
    const finalLeft = generateTacticSequence(
      { id: 'attack-throwin', side: 'left', throwInZone: 'opp-final' },
      makeSeqRng([0.5]), // picks RAM
    )
    expect(finalLeft.steps[0]?.ballHolder).toBe('ST')
    expect(finalLeft.steps[0]!.players.ST.x).toBeGreaterThanOrEqual(74)
    expect(finalLeft.steps[0]!.players.ST.y).toBeLessThanOrEqual(8)
    expect(finalLeft.steps.map((s) => s.ballHolder)).toEqual(['ST', 'RAM', 'GOAL'])

    const finalLeftCm = generateTacticSequence(
      { id: 'attack-throwin', side: 'left', throwInZone: 'opp-final' },
      makeSeqRng([0.95]), // picks CM second-line
    )
    expect(finalLeftCm.steps.map((s) => s.ballHolder)).toEqual(['ST', 'CM', 'GOAL'])
  })

  it('attack-corner positions ST at corner and shifts support by side', () => {
    const base = defaultFormationPoints()
    const leftCorner = generateTacticSequence({ id: 'attack-corner', side: 'left' }, makeSeqRng([0.1]))
    expect(leftCorner.steps[0]?.players.ST).toEqual({ x: 96, y: 5 })
    expect(leftCorner.steps[0]!.players.RCB.y).toBeLessThan(base.RCB.y)
    expect(leftCorner.steps[0]!.players.CM.y).toBeLessThan(base.CM.y)
    expect(leftCorner.steps.map((s) => s.ballHolder)).toEqual(['ST', 'LAM', 'GOAL'])

    const rightCorner = generateTacticSequence({ id: 'attack-corner', side: 'right' }, makeSeqRng([0.1]))
    expect(rightCorner.steps[0]?.players.ST).toEqual({ x: 96, y: 95 })
    expect(rightCorner.steps[0]!.players.LCB.y).toBeGreaterThan(base.LCB.y)
    expect(rightCorner.steps[0]!.players.CM.y).toBeGreaterThan(base.CM.y)
    expect(rightCorner.steps.map((s) => s.ballHolder)).toEqual(['ST', 'RAM', 'GOAL'])
  })

  it('generates all defense and transition scenarios with valid bounds and 7 opponents', () => {
    const ids = ['defense-open', 'defense-corner', 'defense-throwin', 'counter-attack'] as const
    for (const id of ids) {
      const seq = generateTacticSequence({ id, side: 'left' })
      expect(seq.steps.length).toBeGreaterThanOrEqual(3)
      if (id.startsWith('defense-')) {
        expect(seq.forceShowOpponents).toBe(true)
      }
      for (const step of seq.steps) {
        expect(step.opponents).toHaveLength(7)
        if (id.startsWith('defense-')) {
          expect(step.players.ST.x).toBeGreaterThanOrEqual(78)
        }
        for (const slot of FORMATION_SLOTS) {
          expect(step.players[slot].x).toBeGreaterThanOrEqual(2)
          expect(step.players[slot].x).toBeLessThanOrEqual(98)
          expect(step.players[slot].y).toBeGreaterThanOrEqual(2)
          expect(step.players[slot].y).toBeLessThanOrEqual(98)
        }
      }
    }
  })
})
