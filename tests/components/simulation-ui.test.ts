// @vitest-environment happy-dom
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { generateTacticSequence } from '#shared/tactics/scenarios'
import SimulationOverlaySvg from '~/components/SimulationOverlaySvg.vue'
import SimulationToolbar from '~/components/SimulationToolbar.vue'

describe('SimulationOverlaySvg & SimulationToolbar', () => {
  it('renders 7 activity zones in zones mode and dims unselected slots when one is focused', () => {
    const Host = defineComponent({
      components: { SimulationOverlaySvg },
      template:
        '<svg viewBox="0 0 1000 620"><SimulationOverlaySvg mode="zones" selected-zone-slot="CM" :step="null" :show-opponents="false" /></svg>',
    })

    const wrapper = mount(Host)
    const zones = wrapper.findAll('[data-zone-slot]')
    expect(zones).toHaveLength(7)

    const cm = wrapper.get('[data-zone-slot="CM"]')
    const gk = wrapper.get('[data-zone-slot="GK"]')
    expect(Number(cm.attributes('fill-opacity'))).toBeGreaterThan(Number(gk.attributes('fill-opacity')))
  })

  it('renders arrows, ball, and 7 opponent markers in scenario mode only when showOpponents is true', () => {
    const seq = generateTacticSequence({ id: 'defense-open' })
    const step = seq.steps[0]!

    const makeHost = (showOpponents: boolean) =>
      defineComponent({
        components: { SimulationOverlaySvg },
        setup: () => ({ step, showOpponents }),
        template:
          '<svg viewBox="0 0 1000 620"><SimulationOverlaySvg mode="scenario" :selected-zone-slot="null" :step="step" :show-opponents="showOpponents" /></svg>',
      })

    const withOpp = mount(makeHost(true))
    expect(withOpp.findAll('[data-opponent-token]')).toHaveLength(7)
    expect(withOpp.find('[data-simulation-ball]').exists()).toBe(true)
    expect(withOpp.findAll('[data-tactic-arrow]').length).toBe(step.arrows.length)

    const withoutOpp = mount(makeHost(false))
    expect(withoutOpp.findAll('[data-opponent-token]')).toHaveLength(0)
  })

  it('renders throw-in sub-controls, captions, and emits playback actions in SimulationToolbar', async () => {
    const seq = generateTacticSequence({ id: 'attack-throwin', side: 'left', throwInZone: 'own-half' })
    const wrapper = mount(SimulationToolbar, {
      props: {
        activeMode: 'scenario',
        selectedTactic: 'attack-throwin',
        side: 'left',
        throwInZone: 'own-half',
        showOpponents: true,
        effectiveShowOpponents: true,
        forceOpponents: false,
        selectedZoneSlot: null,
        currentStep: seq.steps[0]!,
        totalSteps: seq.steps.length,
        stepIndex: 0,
        isPlaying: true,
        playbackSpeed: 1,
        menuOpen: false,
      },
    })

    expect(wrapper.text()).toContain(seq.steps[0]!.title)
    expect(wrapper.get('button[data-side="right"]').exists()).toBe(true)
    expect(wrapper.get('button[data-throwin-zone="opp-final"]').exists()).toBe(true)

    await wrapper.get('button[data-side="right"]').trigger('click')
    expect(wrapper.emitted('setSide')?.[0]).toEqual(['right'])

    await wrapper.get('button[data-throwin-zone="opp-final"]').trigger('click')
    expect(wrapper.emitted('setThrowInZone')?.[0]).toEqual(['opp-final'])

    await wrapper.get('button[data-sim-play-toggle]').trigger('click')
    expect(wrapper.emitted('togglePlay')).toHaveLength(1)

    await wrapper.get('button[data-sim-next]').trigger('click')
    expect(wrapper.emitted('next')).toHaveLength(1)

    await wrapper.get('button[data-sim-replay]').trigger('click')
    expect(wrapper.emitted('replay')).toHaveLength(1)
  })
})
