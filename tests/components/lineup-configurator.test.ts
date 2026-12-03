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
  it('moves an already-assigned player without duplicating across slots, clears slots, and emits save', async () => {
    const wrapper = mount(LineupConfigurator, {
      props: {
        lineup: { ...createEmptyLineup(), GK: 'p1', CM: 'p2' },
        players,
        saving: false,
      },
    })

    expect(wrapper.text()).toContain('2/7')

    // Reassign p1 from GK to ST -> GK must become null automatically
    const stSelect = wrapper.get('select[data-slot-select="ST"]')
    await stSelect.setValue('p1')

    expect((wrapper.get('select[data-slot-select="GK"]').element as HTMLSelectElement).value).toBe('')
    expect((wrapper.get('select[data-slot-select="ST"]').element as HTMLSelectElement).value).toBe('p1')
    expect(wrapper.text()).toContain('2/7')

    // Clear CM slot -> count becomes 1/7
    await wrapper.get('button[data-slot-clear="CM"]').trigger('click')
    expect(wrapper.text()).toContain('1/7')

    await wrapper.get('button[data-save-lineup]').trigger('click')
    expect(wrapper.emitted('save')?.[0]?.[0]).toEqual({
      ...createEmptyLineup(),
      ST: 'p1',
    })
  })
})
