// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createEmptyLineup, createEmptyReserves, type Player } from '#shared/types/playbook'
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
    expect(stButton.attributes('style')).toContain('left: 72%')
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

  it('runs tactical simulation and activity zones inside pitch shell including fullscreen', async () => {
    const wrapper = mount(TacticalPitch, {
      props: {
        lineup: createEmptyLineup(),
        players: [],
        showControls: true,
        showSimulation: true,
      },
    })

    // Open simulation menu from inside pitch shell
    await wrapper.get('button[data-sim-trigger]').trigger('click')
    expect(wrapper.find('button[data-tactic-option="attack-buildup"]').exists()).toBe(true)

    // Choose Attack Build-up -> empty slots render default tactical badges and move from static 2-1-2-1
    await wrapper.get('button[data-tactic-option="attack-buildup"]').trigger('click')
    expect(wrapper.find('[data-simulation-ball]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Bước 1')

    // Works inside Fullscreen at 100% with zero scroll
    await wrapper.get('button[data-fullscreen-toggle]').trigger('click')
    expect(wrapper.get('[data-pitch-shell]').classes()).toContain('fixed')
    expect(wrapper.get('[data-pitch-stage]').classes()).toContain('overflow-hidden')
    expect(wrapper.find('button[data-sim-play-toggle]').exists()).toBe(true)

    // Switch to Activity Zones -> 7 ellipses + clicking CM focuses CM tip
    await wrapper.findAll('button').find((b) => b.text().includes('Đổi bài'))?.trigger('click')
    await wrapper.get('button[data-tactic-option="activity-zones"]').trigger('click')
    expect(wrapper.findAll('[data-zone-slot]')).toHaveLength(7)

    await wrapper.get('button[data-slot="CM"]').trigger('click')
    expect(wrapper.text()).toContain('Trục giữa kết nối toàn đội')

    // Exit restores static 2-1-2-1 coordinates and empty + button
    await wrapper.get('button[data-sim-exit]').trigger('click')
    expect(wrapper.get('button[data-slot="ST"]').attributes('style')).toContain('left: 72%')
    await wrapper.get('button[data-slot="GK"]').trigger('click')
    expect(wrapper.emitted('selectEmptySlot')?.[0]).toEqual(['GK'])
  })

  it('shows all reserves for a slot and supports temporary on-pitch swap without mutating saved lineup', async () => {
    const p2: Player = { ...samplePlayer, id: 'p2', name: 'Trần Lan', nickname: 'Lan', number: 8 }
    const p3: Player = { ...samplePlayer, id: 'p3', name: 'Lê Mai', nickname: 'Mai', number: 12 }
    const p4: Player = { ...samplePlayer, id: 'p4', name: 'Phạm An', nickname: 'An', number: 15 }

    const wrapper = mount(TacticalPitch, {
      props: {
        lineup: { ...createEmptyLineup(), ST: 'p1' },
        reserves: { ...createEmptyReserves(), ST: ['p2', 'p3', 'p4'] },
        players: [samplePlayer, p2, p3, p4],
        showSimulation: true,
      },
    })

    // All 3 reserves are displayed under ST (no max cap)
    const reserveButtons = wrapper.findAll('[data-slot-reserves="ST"] button')
    expect(reserveButtons).toHaveLength(3)
    expect(wrapper.get('button[data-slot="ST"]').text()).toContain('Vy Sóc')

    // Click p2 reserve chip -> p2 becomes temporary starter, p1 moves down to reserves
    await wrapper.get('button[data-reserve-swap="ST:p2"]').trigger('click')
    expect(wrapper.get('button[data-slot="ST"]').text()).toContain('Lan')
    expect(wrapper.find('button[data-reserve-swap="ST:p1"]').exists()).toBe(true)
    expect(wrapper.find('button[data-reset-temp-swaps]').exists()).toBe(true)

    // Reset restores original configured starter
    await wrapper.get('button[data-reset-temp-swaps]').trigger('click')
    expect(wrapper.get('button[data-slot="ST"]').text()).toContain('Vy Sóc')
    expect(wrapper.find('button[data-reset-temp-swaps]').exists()).toBe(false)
  })
})
