<script setup lang="ts">
import { computed, ref } from 'vue'
import type { LineupSlots, Player } from '#shared/types/playbook'
import {
  findAssignedSlot,
  formatPreferredPosition,
  getPlayerInitials,
  getSlotBadgeClass,
} from '~/utils/playerDisplay'

const props = defineProps<{
  players: Player[]
  lineup: LineupSlots
  adminUnlocked: boolean
}>()

const emit = defineEmits<{
  view: [player: Player]
  edit: [player: Player]
  delete: [player: Player]
}>()

const searchQuery = ref('')

const filteredPlayers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return props.players
  return props.players.filter(
    (p) =>
      p.name.toLowerCase().includes(q)
      || p.nickname.toLowerCase().includes(q)
      || String(p.number).includes(q),
  )
})
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs sm:p-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="font-display text-xl font-bold tracking-wide text-ink">
          DANH SÁCH CẦU THỦ ({{ players.length }})
        </h2>
        <p class="mt-0.5 text-xs text-ink-muted">
          Tất cả chị em đã đăng ký. Bấm để xem chi tiết hoặc sửa{{ adminUnlocked ? '/xóa' : '' }}.
        </p>
      </div>

      <div class="w-full sm:w-56">
        <label for="roster-search" class="sr-only">Tìm kiếm cầu thủ</label>
        <input
          id="roster-search"
          v-model="searchQuery"
          type="search"
          placeholder="Tìm tên hoặc số áo..."
          class="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
        >
      </div>
    </div>

    <div v-if="filteredPlayers.length === 0" class="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-ink-muted">
      {{ players.length === 0 ? 'Chưa có cầu thủ nào được thêm.' : 'Không tìm thấy cầu thủ phù hợp.' }}
    </div>

    <ul v-else class="mt-4 space-y-2.5">
      <li
        v-for="player in filteredPlayers"
        :key="player.id"
        class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
      >
        <button
          type="button"
          class="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark rounded-lg"
          @click="emit('view', player)"
        >
          <span
            class="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white text-sm font-bold text-white shadow-xs"
            :class="player.preferredPosition === 'GK' ? 'bg-gk-amber' : 'bg-team-crimson'"
          >
            <img
              v-if="player.avatar"
              :src="player.avatar"
              :alt="player.name"
              width="44"
              height="44"
              class="size-full object-cover"
            >
            <span v-else>{{ getPlayerInitials(player.name) }}</span>
          </span>

          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-display text-sm font-bold text-ink">#{{ player.number }}</span>
              <span class="truncate text-sm font-semibold text-ink">{{ player.name }}</span>
              <span
                v-if="findAssignedSlot(lineup, player.id)"
                class="rounded-md px-1.5 py-0.5 text-[11px] font-bold"
                :class="getSlotBadgeClass(findAssignedSlot(lineup, player.id)!)"
              >
                Đá chính: {{ findAssignedSlot(lineup, player.id) }}
              </span>
            </div>
            <p class="mt-0.5 truncate text-xs text-ink-muted">
              {{ formatPreferredPosition(player.preferredPosition) }}{{ player.nickname ? ` • ${player.nickname}` : '' }}
            </p>
          </div>
        </button>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-ink hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
            @click="emit('edit', player)"
          >
            Sửa
          </button>
          <button
            v-if="adminUnlocked"
            type="button"
            class="min-h-11 cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            @click="emit('delete', player)"
          >
            Xóa
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>
