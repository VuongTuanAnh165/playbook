// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createEmptyLineup, type Player } from '#shared/types/playbook'
import SlotAssignModal from '~/components/SlotAssignModal.vue'

const players: Player[] = [
  {
    id: 'p1',
    name: 'Ngọc Hân',
    nickname: '',
    number: 1,
    preferredPosition: 'GK',
    dominantFoot: 'right',
    strengths: [],
    bio: '',
    avatar: '',
    createdAt: '2026-12-03T00:00:00.000Z',
    updatedAt: '2026-12-03T00:00:00.000Z',
  },
  {
    id: 'p2',
    name: 'Lan Anh',
    nickname: 'Anh Bông',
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

describe('SlotAssignModal', () => {
  it('excludes players assigned to other slots, filters remaining roster, and emits assign/addNew', async () => {
    const wrapper = mount(SlotAssignModal, {
      props: {
        open: true,
        targetSlot: 'CM',
        lineup: { ...createEmptyLineup(), GK: 'p1' },
        players,
        saving: false,
      },
      global: {
        stubs: {
          Teleport: true,
        },
      },
    })

    expect(wrapper.text()).toContain('CM')
    // p1 is already in GK so should NOT appear in CM's pick list
    expect(wrapper.text()).not.toContain('Ngọc Hân')
    expect(wrapper.findAll('button[data-pick-player]')).toHaveLength(1)

    await wrapper.get('input[type="search"]').setValue('Lan')
    const pickButtons = wrapper.findAll('button[data-pick-player]')
    expect(pickButtons).toHaveLength(1)

    await pickButtons[0]!.trigger('click')
    expect(wrapper.emitted('assign')?.[0]).toEqual(['CM', 'p2'])

    await wrapper.get('button[data-add-for-slot]').trigger('click')
    expect(wrapper.emitted('addNew')?.[0]).toEqual(['CM'])
  })
})
