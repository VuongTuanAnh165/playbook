<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { FormationSlot } from '#shared/constants/formation'
import type { Player } from '#shared/types/playbook'
import {
  countAssignedSlots,
  findAssignedSlot,
  getPlayerDisplayName,
  getPlayerInitials,
} from '~/utils/playerDisplay'

const router = useRouter()
const { squad, loading, error, initSquad, syncWithMeta } = useSquadStore()

await initSquad()

onMounted(() => {
  void syncWithMeta()
})

const selectedPlayer = ref<Player | null>(null)
const selectedSlot = ref<FormationSlot | null>(null)

const starterCount = computed(() => countAssignedSlots(squad.value.lineup))

function openPlayerModal(player: Player, slot: FormationSlot | null): void {
  selectedPlayer.value = player
  selectedSlot.value = slot ?? findAssignedSlot(squad.value.lineup, player.id)
}

function closeModal(): void {
  selectedPlayer.value = null
  selectedSlot.value = null
}

function handleEmptySlot(slot: FormationSlot): void {
  void router.push({ path: '/setup', query: { slot } })
}
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-7">
    <!-- Top summary bar -->
    <section class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs">
      <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="font-display text-2xl font-bold tracking-wide text-ink sm:text-3xl">
            ĐỘI HÌNH RA SÂN 2-1-2-1
          </h1>
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-turf-dark">
            {{ starterCount }}/7 vị trí
          </span>
        </div>
        <p class="text-sm text-ink-muted">
          Bấm vào từng cầu thủ trên sân để xem thông tin chi tiết &amp; vai trò chiến thuật.
        </p>
      </div>

      <NuxtLink
        to="/setup"
        class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-team-crimson px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-team-crimson-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-team-crimson"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>Thêm cầu thủ &amp; Xếp đội hình</span>
      </NuxtLink>
    </section>

    <div
      v-if="error"
      role="alert"
      class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
    >
      {{ error }}
    </div>

    <div
      v-if="loading && squad.players.length === 0"
      class="aspect-[1000/620] w-full animate-pulse rounded-2xl bg-emerald-900/20"
    />

    <TacticalPitch
      v-else
      :lineup="squad.lineup"
      :players="squad.players"
      @select-player="openPlayerModal"
      @select-empty-slot="handleEmptySlot"
    />

    <!-- Empty state guidance when no players registered yet -->
    <section
      v-if="!loading && squad.players.length === 0"
      class="rounded-2xl border border-dashed border-slate-300 bg-surface p-6 text-center"
    >
      <h2 class="text-base font-semibold text-ink">Đội bóng chưa có cầu thủ nào</h2>
      <p class="mt-1 text-sm text-ink-muted">
        Các chị em hãy vào màn Cấu hình để tự thêm hồ sơ và đăng ký vào 7 vị trí trên sân.
      </p>
      <NuxtLink
        to="/setup"
        class="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-turf-dark px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
      >
        Bắt đầu thêm cầu thủ
      </NuxtLink>
    </section>

    <!-- Registered squad strip -->
    <section v-else class="rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-bold uppercase tracking-wide text-ink">
          Danh sách đội đã đăng ký ({{ squad.players.length }})
        </h2>
        <NuxtLink
          to="/setup"
          class="text-xs font-semibold text-turf-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
        >
          Chỉnh sửa / Xếp chỗ →
        </NuxtLink>
      </div>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="player in squad.players"
          :key="player.id"
          type="button"
          class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left transition-colors hover:border-turf-dark hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
          @click="openPlayerModal(player, findAssignedSlot(squad.lineup, player.id))"
        >
          <span
            class="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-white"
            :class="player.preferredPosition === 'GK' ? 'bg-gk-amber' : 'bg-team-crimson'"
          >
            <img
              v-if="player.avatar"
              :src="player.avatar"
              :alt="player.name"
              width="28"
              height="28"
              class="size-full object-cover"
            >
            <span v-else>{{ getPlayerInitials(player.name) }}</span>
          </span>
          <span class="text-sm font-medium text-ink">
            #{{ player.number }} {{ getPlayerDisplayName(player) }}
          </span>
          <span
            v-if="findAssignedSlot(squad.lineup, player.id)"
            class="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-turf-dark"
          >
            {{ findAssignedSlot(squad.lineup, player.id) }}
          </span>
        </button>
      </div>
    </section>

    <PlayerDetailModal
      :open="selectedPlayer !== null"
      :player="selectedPlayer"
      :assigned-slot="selectedSlot"
      @close="closeModal"
    />
  </div>
</template>
