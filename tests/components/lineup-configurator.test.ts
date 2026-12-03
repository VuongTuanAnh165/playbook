// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createEmptyLineup, type Player } from '#shared/types/playbook'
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
})
