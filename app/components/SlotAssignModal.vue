<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { FormationSlot } from '#shared/constants/formation'
import {
  createEmptyReserves,
  type LineupReserves,
  type LineupSlots,
  type Player,
} from '#shared/types/playbook'
import {
  findAssignedSlot,
  formatPreferredPosition,
  getPlayerInitials,
  getSlotBadgeClass,
  getSlotMeta,
  isPlayerAssignedAnywhere,
} from '~/utils/playerDisplay'

const props = withDefaults(
  defineProps<{
    open: boolean
    targetSlot: FormationSlot | null
    lineup: LineupSlots
    reserves?: LineupReserves
    players: Player[]
    saving: boolean
  }>(),
  {
    reserves: () => createEmptyReserves(),
  },
)

const emit = defineEmits<{
  close: []
  assign: [slot: FormationSlot, playerId: string | null]
  assignReserve: [slot: FormationSlot, playerId: string, add: boolean]
  addNew: [slot: FormationSlot]
}>()

const assignMode = ref<'starter' | 'reserve'>('starter')
const searchQuery = ref('')
const searchInputRef = ref<HTMLInputElement | null>(null)

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      assignMode.value = 'starter'
      searchQuery.value = ''
      await nextTick()
      searchInputRef.value?.focus()
    }
  },
)

const slotMeta = computed(() => (props.targetSlot ? getSlotMeta(props.targetSlot) : null))
const currentOccupantId = computed(() => (props.targetSlot ? props.lineup[props.targetSlot] : null))
const currentReserveIds = computed(() => (props.targetSlot ? (props.reserves[props.targetSlot] ?? []) : []))

const availablePlayers = computed(() => {
  const slot = props.targetSlot
  if (!slot) return []
  return props.players.filter((p) => {
    if (isPlayerAssignedAnywhere(props.lineup, props.reserves, p.id, slot)) {
      return false
    }
    if (assignMode.value === 'reserve') {
      return props.lineup[slot] !== p.id
    }
    return true
  })
})

const filteredPlayers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return availablePlayers.value
  return availablePlayers.value.filter(
    (p) =>
      p.name.toLowerCase().includes(q)
      || p.nickname.toLowerCase().includes(q)
      || String(p.number).includes(q),
  )
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && targetSlot && slotMeta"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      @click.self="emit('close')"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="slot-assign-title"
        class="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-surface shadow-2xl sm:rounded-2xl"
        @keydown.escape="emit('close')"
      >
        <div class="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <div class="flex items-center gap-2">
              <span
                class="rounded-lg px-2 py-0.5 font-display text-xs font-bold"
                :class="getSlotBadgeClass(targetSlot)"
              >
                {{ targetSlot }}
              </span>
              <h2 id="slot-assign-title" class="text-base font-bold text-ink">
                Chọn cầu thủ cho {{ slotMeta.label }}
              </h2>
            </div>
            <p class="mt-0.5 text-xs text-ink-muted">
              {{ slotMeta.shortHint }}
            </p>
          </div>

          <button
            type="button"
            aria-label="Đóng chọn cầu thủ"
            class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
            @click="emit('close')"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="space-y-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div class="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/80 p-1">
            <button
              type="button"
              class="min-h-9 cursor-pointer rounded-lg text-xs font-semibold transition-colors"
              :class="assignMode === 'starter' ? 'bg-white text-turf-dark shadow-xs' : 'text-ink-muted hover:text-ink'"
              @click="assignMode = 'starter'"
            >
              Đá chính
            </button>
            <button
              type="button"
              class="min-h-9 cursor-pointer rounded-lg text-xs font-semibold transition-colors"
              :class="assignMode === 'reserve' ? 'bg-white text-turf-dark shadow-xs' : 'text-ink-muted hover:text-ink'"
              @click="assignMode = 'reserve'"
            >
              Dự bị ({{ currentReserveIds.length }})
            </button>
          </div>

          <div class="flex gap-2">
            <label for="slot-assign-search" class="sr-only">Tìm cầu thủ</label>
            <input
              id="slot-assign-search"
              ref="searchInputRef"
              v-model="searchQuery"
              type="search"
              placeholder="Tìm tên hoặc số áo..."
              class="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
            >
            <button
              type="button"
              data-add-for-slot
              class="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-team-crimson px-3.5 text-xs font-semibold text-white hover:bg-team-crimson-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-team-crimson"
              @click="emit('addNew', targetSlot)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Thêm mới</span>
            </button>
          </div>

          <button
            v-if="assignMode === 'starter' && currentOccupantId"
            type="button"
            :disabled="saving"
            class="min-h-10 w-full cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60"
            @click="emit('assign', targetSlot, null)"
          >
            Để trống vị trí {{ targetSlot }}
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-4">
          <div v-if="filteredPlayers.length === 0" class="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-ink-muted">
            {{
              players.length === 0
                ? 'Chưa có cầu thủ nào — bấm "Thêm mới" để đăng ký ngay.'
                : availablePlayers.length === 0
                  ? 'Tất cả cầu thủ hiện đã được xếp vào các vị trí khác trên sân.'
                  : 'Không tìm thấy cầu thủ phù hợp.'
            }}
          </div>

          <ul v-else class="space-y-2">
            <li v-for="player in filteredPlayers" :key="player.id">
              <button
                type="button"
                data-pick-player
                :disabled="saving"
                class="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark disabled:opacity-60"
                :class="
                  (assignMode === 'starter' ? currentOccupantId === player.id : currentReserveIds.includes(player.id))
                    ? 'border-turf-dark bg-emerald-50'
                    : 'border-slate-200 bg-white hover:border-turf-dark hover:bg-slate-50'
                "
                @click="
                  assignMode === 'starter'
                    ? emit('assign', targetSlot, player.id)
                    : emit('assignReserve', targetSlot, player.id, !currentReserveIds.includes(player.id))
                "
              >
                <div class="flex min-w-0 items-center gap-3">
                  <span
                    class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-white"
                    :class="player.preferredPosition === 'GK' ? 'bg-gk-amber' : 'bg-team-crimson'"
                  >
                    <img
                      v-if="player.avatar"
                      :src="player.avatar"
                      :alt="player.name"
                      width="40"
                      height="40"
                      class="size-full object-cover"
                    >
                    <span v-else>{{ getPlayerInitials(player.name) }}</span>
                  </span>
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-ink">
                      #{{ player.number }} {{ player.name }}{{ player.nickname ? ` (${player.nickname})` : '' }}
                    </p>
                    <p class="text-xs text-ink-muted">
                      {{ formatPreferredPosition(player.preferredPosition) }}
                      <template v-if="findAssignedSlot(lineup, player.id)">
                        • Đang đá: {{ findAssignedSlot(lineup, player.id) }}
                      </template>
                    </p>
                  </div>
                </div>

                <span
                  class="shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold"
                  :class="
                    (assignMode === 'starter' ? currentOccupantId === player.id : currentReserveIds.includes(player.id))
                      ? 'bg-turf-dark text-white'
                      : 'bg-slate-100 text-ink'
                  "
                >
                  {{
                    assignMode === 'starter'
                      ? (currentOccupantId === player.id ? 'Đang chọn' : 'Xếp vào')
                      : (currentReserveIds.includes(player.id) ? 'Gỡ dự bị' : 'Thêm dự bị')
                  }}
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </Teleport>
</template>
