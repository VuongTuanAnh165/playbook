<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { FormationSlot } from '#shared/constants/formation'
import type { Player } from '#shared/types/playbook'
import {
  formatDominantFoot,
  formatPreferredPosition,
  getPlayerInitials,
  getSlotMeta,
} from '~/utils/playerDisplay'

const props = withDefaults(
  defineProps<{
    open: boolean
    player: Player | null
    assignedSlot: FormationSlot | null
    canManageSlot?: boolean
    adminUnlocked?: boolean
  }>(),
  {
    canManageSlot: false,
    adminUnlocked: false,
  },
)

const emit = defineEmits<{
  close: []
  swapSlot: [slot: FormationSlot]
  unassignSlot: [slot: FormationSlot]
  editPlayer: [player: Player]
}>()

const closeBtnRef = ref<HTMLButtonElement | null>(null)

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      await nextTick()
      closeBtnRef.value?.focus()
    }
  },
)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && player"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      @click.self="emit('close')"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-labelledby="`player-modal-title-${player.id}`"
        class="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-2xl"
        @keydown.escape="emit('close')"
      >
        <div class="relative bg-turf-dark px-5 pt-5 pb-6 text-white">
          <button
            ref="closeBtnRef"
            type="button"
            aria-label="Đóng thông tin cầu thủ"
            class="absolute top-3 right-3 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            @click="emit('close')"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>

          <div class="flex items-center gap-4 pr-10">
            <div
              class="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white shadow-md"
              :class="assignedSlot === 'GK' || player.preferredPosition === 'GK' ? 'bg-gk-amber' : 'bg-team-crimson'"
            >
              <img
                v-if="player.avatar"
                :src="player.avatar"
                :alt="player.name"
                width="64"
                height="64"
                class="size-full object-cover"
              >
              <span v-else class="font-display text-2xl font-bold">
                {{ getPlayerInitials(player.name) }}
              </span>
            </div>

            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-lg bg-white/15 px-2 py-0.5 font-display text-sm font-bold tracking-wide">
                  #{{ player.number }}
                </span>
                <span
                  v-if="assignedSlot"
                  class="rounded-lg bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-950"
                >
                  Đang đá: {{ assignedSlot }}
                </span>
              </div>
              <h2
                :id="`player-modal-title-${player.id}`"
                class="mt-1.5 text-xl font-bold leading-snug text-white"
              >
                {{ player.name }}
              </h2>
              <p v-if="player.nickname" class="text-sm text-emerald-100">
                Biệt danh: {{ player.nickname }}
              </p>
            </div>
          </div>
        </div>

        <div class="space-y-4 p-5">
          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p class="text-xs font-medium text-ink-muted">Vị trí sở trường</p>
              <p class="mt-1 text-sm font-semibold text-ink">
                {{ formatPreferredPosition(player.preferredPosition) }}
              </p>
            </div>
            <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p class="text-xs font-medium text-ink-muted">Chân thuận</p>
              <p class="mt-1 text-sm font-semibold text-ink">
                {{ formatDominantFoot(player.dominantFoot) }}
              </p>
            </div>
          </div>

          <div v-if="assignedSlot" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <p class="text-xs font-semibold uppercase tracking-wide text-turf-dark">
              Nhiệm vụ vị trí {{ assignedSlot }} — {{ getSlotMeta(assignedSlot).label }}
            </p>
            <p class="mt-1 text-sm text-ink">
              {{ getSlotMeta(assignedSlot).shortHint }}
            </p>
          </div>

          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-ink-muted">Điểm mạnh</p>
            <div v-if="player.strengths.length > 0" class="mt-2 flex flex-wrap gap-2">
              <span
                v-for="tag in player.strengths"
                :key="tag"
                class="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-800"
              >
                {{ tag }}
              </span>
            </div>
            <p v-else class="mt-1 text-sm text-ink-muted">Chưa chọn điểm mạnh.</p>
          </div>

          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Mô tả &amp; ghi chú chiến thuật
            </p>
            <p class="mt-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-ink">
              {{ player.bio || 'Chưa có mô tả chi tiết cho cầu thủ này.' }}
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-if="canManageSlot && assignedSlot"
                type="button"
                data-action-swap
                class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-turf-dark transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
                @click="emit('swapSlot', assignedSlot)"
              >
                Đổi người
              </button>
              <button
                v-if="canManageSlot && assignedSlot"
                type="button"
                data-action-unassign
                class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                @click="emit('unassignSlot', assignedSlot)"
              >
                Gỡ khỏi sân
              </button>
              <button
                v-if="adminUnlocked"
                type="button"
                data-action-edit
                class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                @click="emit('editPlayer', player)"
              >
                Sửa
              </button>
            </div>

            <button
              type="button"
              class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              @click="emit('close')"
            >
              Đóng lại
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
