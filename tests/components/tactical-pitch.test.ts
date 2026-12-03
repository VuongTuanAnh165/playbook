// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createEmptyLineup, type Player } from '#shared/types/playbook'
import TacticalPitch from '~/components/TacticalPitch.vue'
import PlayerDetailModal from '~/components/PlayerDetailModal.vue'

const samplePlayer: Player = {
  id: 'p1',
  name: 'Nguyễn Thảo Vy',
  nickname: 'Vy Sóc',
  number: 9,
  preferredPosition: 'ST',
  dominantFoot: 'left',
  strengths: ['Tốc độ', 'Dứt điểm'],
  bio: 'Chạy chỗ thông minh <img src=x onerror=alert(1)>',
  avatar: '',
  createdAt: '2026-12-03T00:00:00.000Z',
  updatedAt: '2026-12-03T00:00:00.000Z',
}

describe('TacticalPitch & PlayerDetailModal', () => {
  it('renders all 7 formation slots and emits selectPlayer / selectEmptySlot', async () => {
    const lineup = { ...createEmptyLineup(), ST: 'p1' }
    const wrapper = mount(TacticalPitch, {
      props: {
        lineup,
        players: [samplePlayer],
      },
    })

    const buttons = wrapper.findAll('button[data-slot]')
    expect(buttons).toHaveLength(7)

    const stButton = wrapper.get('button[data-slot="ST"]')
    expect(stButton.attributes('style')).toContain('left: 88%')
    expect(stButton.attributes('style')).toContain('top: 50%')
    expect(stButton.text()).toContain('9')
    expect(stButton.text()).toContain('Vy Sóc')

    await stButton.trigger('click')
    expect(wrapper.emitted('selectPlayer')?.[0]).toEqual([samplePlayer, 'ST'])

    const gkButton = wrapper.get('button[data-slot="GK"]')
    await gkButton.trigger('click')
    expect(wrapper.emitted('selectEmptySlot')?.[0]).toEqual(['GK'])
  })

  it('renders player details safely as plain text and closes on Escape or close button', async () => {
    const wrapper = mount(PlayerDetailModal, {
      props: {
        open: true,
        player: samplePlayer,
        assignedSlot: 'ST',
      },
      global: {
        stubs: {
          Teleport: true,
        },
      },
    })

    const dialog = wrapper.get('[role="dialog"]')
    expect(dialog.attributes('aria-modal')).toBe('true')
    expect(dialog.text()).toContain('Nguyễn Thảo Vy')
    expect(dialog.text()).toContain('<img src=x onerror=alert(1)>')
    expect(dialog.find('img[src="x"]').exists()).toBe(false)

    await wrapper.get('button[aria-label="Đóng thông tin cầu thủ"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)

    await dialog.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
