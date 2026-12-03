import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTacticSimulation } from '~/composables/useTacticSimulation'

describe('useTacticSimulation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('activates activity-zones mode and pauses any running playback', () => {
    const sim = useTacticSimulation()
    sim.selectTactic('attack-buildup')
    expect(sim.activeMode.value).toBe('scenario')
    expect(sim.isPlaying.value).toBe(true)

    sim.selectTactic('activity-zones')
    expect(sim.activeMode.value).toBe('zones')
    expect(sim.isPlaying.value).toBe(false)
    sim.selectZoneSlot('CM')
    expect(sim.selectedZoneSlot.value).toBe('CM')
    sim.cleanup()
  })

  it('auto-advances steps during playback without overshooting the final step', () => {
    const sim = useTacticSimulation()
    sim.selectTactic('defense-open')
    const total = sim.sequence.value!.steps.length
    expect(sim.currentStepIndex.value).toBe(0)
    expect(sim.isPlaying.value).toBe(true)

    vi.advanceTimersByTime(10_000)
    expect(sim.currentStepIndex.value).toBe(total - 1)
    expect(sim.isPlaying.value).toBe(false)

    sim.prevStep()
    expect(sim.currentStepIndex.value).toBe(total - 2)
    sim.nextStep()
    expect(sim.currentStepIndex.value).toBe(total - 1)

    // Pressing togglePlay at final step rebuilds & restarts from step 0
    sim.togglePlay()
    expect(sim.currentStepIndex.value).toBe(0)
    expect(sim.isPlaying.value).toBe(true)
    sim.cleanup()
  })

  it('always forces opponents visible in defense scenarios even when toggle is off', () => {
    const sim = useTacticSimulation()
    sim.selectTactic('attack-buildup')
    sim.toggleOpponents()
    expect(sim.showOpponents.value).toBe(false)
    expect(sim.effectiveShowOpponents.value).toBe(false)

    sim.selectTactic('defense-corner')
    expect(sim.effectiveShowOpponents.value).toBe(true)
    sim.cleanup()
  })

  it('stops timers on pause/exit and resets to step 0 on replayRandom', () => {
    const sim = useTacticSimulation()
    sim.selectTactic('attack-buildup')
    sim.pause()
    expect(sim.isPlaying.value).toBe(false)

    vi.advanceTimersByTime(5_000)
    expect(sim.currentStepIndex.value).toBe(0)

    sim.nextStep()
    expect(sim.currentStepIndex.value).toBe(1)
    sim.replayRandom()
    expect(sim.currentStepIndex.value).toBe(0)
    expect(sim.isPlaying.value).toBe(true)

    sim.exitSimulation()
    expect(sim.activeMode.value).toBe('idle')
    expect(sim.isPlaying.value).toBe(false)
    sim.cleanup()
  })
})
