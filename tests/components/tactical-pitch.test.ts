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

  it('supports zoom in/out/reset between 100% and 200% and toggles fullscreen safely', async () => {
    const wrapper = mount(TacticalPitch, {
      props: {
        lineup: createEmptyLineup(),
        players: [],
        showControls: true,
      },
    })

    const zoomIn = wrapper.get('button[aria-label="Phóng to sân bóng"]')
    const zoomOut = wrapper.get('button[aria-label="Thu nhỏ sân bóng"]')
    const zoomReset = wrapper.get('button[data-zoom-reset]')
    const canvas = wrapper.get('[data-pitch-canvas]')
    const stage = wrapper.get('[data-pitch-stage]')

    expect(zoomReset.text()).toContain('100%')
    expect(canvas.attributes('style')).toContain('width: 100%')
    expect(stage.classes()).toContain('overflow-hidden')

    await zoomIn.trigger('click')
    expect(zoomReset.text()).toContain('125%')
    expect(canvas.attributes('style')).toContain('width: 125%')
    expect(stage.classes()).toContain('overflow-auto')

    // Click zoomIn 5 more times — must clamp at 200%
    for (let i = 0; i < 5; i++) await zoomIn.trigger('click')
    expect(zoomReset.text()).toContain('200%')

    await zoomOut.trigger('click')
    expect(zoomReset.text()).toContain('175%')

    await zoomReset.trigger('click')
    expect(zoomReset.text()).toContain('100%')
    expect(stage.classes()).toContain('overflow-hidden')

    const fsBtn = wrapper.get('button[data-fullscreen-toggle]')
    expect(fsBtn.attributes('aria-pressed')).toBe('false')
    await fsBtn.trigger('click')
    expect(fsBtn.attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-pitch-shell]').classes()).toContain('fixed')
    expect(stage.classes()).toContain('overflow-hidden')
    expect(canvas.classes()).not.toContain('min-w-full')
    expect(canvas.attributes('style')).toContain('100cqh')

    await zoomIn.trigger('click')
    expect(stage.classes()).toContain('overflow-auto')
    expect(canvas.attributes('style')).toContain('1.25')

    await fsBtn.trigger('click')
    expect(fsBtn.attributes('aria-pressed')).toBe('false')
  })

  it('renders player details safely as plain text and emits quick slot actions', async () => {
    const wrapper = mount(PlayerDetailModal, {
      props: {
        open: true,
        player: samplePlayer,
        assignedSlot: 'ST',
        canManageSlot: true,
        adminUnlocked: true,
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

    await wrapper.get('button[data-action-swap]').trigger('click')
    expect(wrapper.emitted('swapSlot')?.[0]).toEqual(['ST'])

    await wrapper.get('button[data-action-unassign]').trigger('click')
    expect(wrapper.emitted('unassignSlot')?.[0]).toEqual(['ST'])

    await wrapper.get('button[data-action-edit]').trigger('click')
    expect(wrapper.emitted('editPlayer')?.[0]).toEqual([samplePlayer])

    await wrapper.get('button[aria-label="Đóng thông tin cầu thủ"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)

    await dialog.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
