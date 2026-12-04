// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createEmptyLineup, createEmptyReserves, type Player } from '#shared/types/playbook'
import LineupConfigurator from '~/components/LineupConfigurator.vue'

const players: Player[] = [
  {
    id: 'p1',
    name: 'Ngọc Hân',
    nickname: '',
    number: 1,
    preferredPosition: 'GK',
    dominantFoot: 'right',
    strengths: ['Phản xạ nhanh'],
    bio: '',
    avatar: '',
    createdAt: '2026-12-03T00:00:00.000Z',
    updatedAt: '2026-12-03T00:00:00.000Z',
  },
  {
    id: 'p2',
    name: 'Lan Anh',
    nickname: '',
    number: 10,
    preferredPosition: 'CM',
    dominantFoot: 'right',
    strengths: ['Giữ nhịp'],
    bio: '',
    avatar: '',
    createdAt: '2026-12-03T00:00:00.000Z',
    updatedAt: '2026-12-03T00:00:00.000Z',
  },
]

describe('LineupConfigurator', () => {
  it('excludes players already assigned to other slots, unlocks them when cleared, and emits save', async () => {
    const wrapper = mount(LineupConfigurator, {
      props: {
        lineup: { ...createEmptyLineup(), GK: 'p1', CM: 'p2' },
        players,
        saving: false,
      },
    })

    expect(wrapper.text()).toContain('2/7')

    // ST select must NOT list p1 (in GK) or p2 (in CM)
    const stSelect = wrapper.get('select[data-slot-select="ST"]')
    const stOptionValues = stSelect.findAll('option').map((o) => o.attributes('value'))
    expect(stOptionValues).toEqual([''])

    // Clear CM slot -> count becomes 1/7 and p2 becomes available in ST
    await wrapper.get('button[data-slot-clear="CM"]').trigger('click')
    expect(wrapper.text()).toContain('1/7')

    const updatedStValues = stSelect.findAll('option').map((o) => o.attributes('value'))
    expect(updatedStValues).toEqual(['', 'p2'])

    await stSelect.setValue('p2')
    expect(wrapper.text()).toContain('2/7')

    await wrapper.get('button[data-save-lineup]').trigger('click')
    expect(wrapper.emitted('save')?.[0]?.[0]).toEqual({
      ...createEmptyLineup(),
      GK: 'p1',
      ST: 'p2',
    })
  })

  it('assigns reserves, hides reserve players from other slots, and emits reserves on save', async () => {
    const p3: Player = {
      ...players[1]!,
      id: 'p3',
      name: 'Thúy Hà',
      number: 45,
    }
    const wrapper = mount(LineupConfigurator, {
      props: {
        lineup: { ...createEmptyLineup(), GK: 'p1' },
        reserves: createEmptyReserves(),
        players: [...players, p3],
        saving: false,
      },
    })

    await wrapper.get('select[data-reserve-add="CM"]').setValue('p2')
    expect(wrapper.find('[data-reserve-chip="CM:p2"]').exists()).toBe(true)

    // p2 is now reserve in CM, so p2 must be hidden from ST starter & ST reserve selects
    const stStarterValues = wrapper
      .get('select[data-slot-select="ST"]')
      .findAll('option')
      .map((o) => o.attributes('value'))
    expect(stStarterValues).toEqual(['', 'p3'])

    const stReserveValues = wrapper
      .get('select[data-reserve-add="ST"]')
      .findAll('option')
      .map((o) => o.attributes('value'))
    expect(stReserveValues).toEqual(['', 'p3'])

    await wrapper.get('button[data-save-lineup]').trigger('click')
    expect(wrapper.emitted('save')?.[0]?.[1]).toEqual({
      ...createEmptyReserves(),
      CM: ['p2'],
    })
  })
})
