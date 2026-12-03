<script setup lang="ts">
import { computed } from 'vue'
import { FORMATION_2121, type FormationSlot } from '#shared/constants/formation'
import type { LineupSlots, Player } from '#shared/types/playbook'
import { getPlayerDisplayName, getPlayerInitials } from '~/utils/playerDisplay'

const props = withDefaults(
  defineProps<{
    lineup: LineupSlots
    players: Player[]
    interactiveEmpty?: boolean
  }>(),
  {
    interactiveEmpty: true,
  },
)

const emit = defineEmits<{
  selectPlayer: [player: Player, slot: FormationSlot]
  selectEmptySlot: [slot: FormationSlot]
}>()

const playerMap = computed(() => {
  const map = new Map<string, Player>()
  for (const player of props.players) {
    map.set(player.id, player)
  }
  return map
})

const slotCards = computed(() =>
  FORMATION_2121.map((meta) => {
    const playerId = props.lineup[meta.slot]
    const player = playerId ? (playerMap.value.get(playerId) ?? null) : null
    return { meta, player }
  }),
)

function handleSlotClick(slot: FormationSlot, player: Player | null): void {
  if (player) {
    emit('selectPlayer', player, slot)
    return
  }
  if (props.interactiveEmpty) {
    emit('selectEmptySlot', slot)
  }
}
</script>

<template>
  <div class="relative w-full aspect-[1000/620] overflow-hidden rounded-2xl border-2 border-emerald-950/30 bg-turf-dark shadow-xl select-none">
    <!-- Horizontal 7v7 Football Pitch SVG -->
    <svg
      viewBox="0 0 1000 620"
      class="absolute inset-0 h-full w-full"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id="turf-stripes" width="125" height="620" patternUnits="userSpaceOnUse">
          <rect x="0" y="0" width="62.5" height="620" fill="#0f5132" />
          <rect x="62.5" y="0" width="62.5" height="620" fill="#146c43" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="1000" height="620" fill="url(#turf-stripes)" />

      <!-- Outer pitch markings -->
      <g fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="3">
        <rect x="28" y="24" width="944" height="572" rx="6" />
        <line x1="500" y1="24" x2="500" y2="596" />
        <circle cx="500" cy="310" r="74" />
        <circle cx="500" cy="310" r="5" fill="rgba(255,255,255,0.85)" />

        <!-- Left penalty area & goal (GK side) -->
        <rect x="28" y="165" width="132" height="290" />
        <rect x="28" y="232" width="52" height="156" />
        <rect x="10" y="262" width="18" height="96" stroke-width="3" />
        <circle cx="118" cy="310" r="4" fill="rgba(255,255,255,0.85)" />
        <path d="M 160 245 A 68 68 0 0 1 160 375" />

        <!-- Right penalty area & goal (Attack side) -->
        <rect x="840" y="165" width="132" height="290" />
        <rect x="920" y="232" width="52" height="156" />
        <rect x="972" y="262" width="18" height="96" stroke-width="3" />
        <circle cx="882" cy="310" r="4" fill="rgba(255,255,255,0.85)" />
        <path d="M 840 245 A 68 68 0 0 0 840 375" />

        <!-- Corner arcs -->
        <path d="M 28 42 A 18 18 0 0 0 46 24" />
        <path d="M 954 24 A 18 18 0 0 0 972 42" />
        <path d="M 46 596 A 18 18 0 0 0 28 578" />
        <path d="M 972 578 A 18 18 0 0 0 954 596" />
      </g>
    </svg>

    <!-- Attack direction hint -->
    <div
      class="pointer-events-none absolute top-2.5 right-4 hidden items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-medium text-white/90 sm:flex"
      aria-hidden="true"
    >
      <span>Hướng tấn công</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </svg>
    </div>

    <!-- 7 Tactical Nodes -->
    <button
      v-for="{ meta, player } in slotCards"
      :key="meta.slot"
      type="button"
      :data-slot="meta.slot"
      :style="{ left: `${meta.x}%`, top: `${meta.y}%` }"
      :aria-label="
        player
          ? `${meta.slot} (${meta.label}): ${player.name}, số áo ${player.number}. Bấm để xem chi tiết.`
          : `${meta.slot} (${meta.label}): Chưa có cầu thủ. Bấm để gán vào đội hình.`
      "
      class="group absolute z-10 flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-xl p-0.5 transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none"
      @click="handleSlotClick(meta.slot, player)"
    >
      <template v-if="player">
        <div class="relative">
          <div
            class="flex size-10 items-center justify-center overflow-hidden rounded-full border-2 border-white shadow-md sm:size-13"
            :class="meta.slot === 'GK' ? 'bg-gk-amber text-white' : 'bg-team-crimson text-white'"
          >
            <img
              v-if="player.avatar"
              :src="player.avatar"
              :alt="player.name"
              width="52"
              height="52"
              class="size-full object-cover"
            >
            <span v-else class="font-display text-sm font-bold tracking-wider sm:text-base">
              {{ getPlayerInitials(player.name) }}
            </span>
          </div>
          <span
            class="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full border border-white bg-ink px-1 py-0.5 font-display text-[11px] font-bold leading-none text-white shadow"
          >
            {{ player.number }}
          </span>
        </div>

        <div class="mt-1 flex items-center gap-1 rounded-full bg-slate-950/85 px-2 py-0.5 text-white shadow-sm">
          <span class="hidden text-[10px] font-semibold uppercase tracking-wide text-amber-300 sm:inline">
            {{ meta.slot }}
          </span>
          <span class="max-w-[70px] truncate text-[10px] font-medium leading-tight sm:max-w-[104px] sm:text-xs">
            {{ getPlayerDisplayName(player) }}
          </span>
        </div>
      </template>

      <template v-else>
        <div
          class="flex size-10 items-center justify-center rounded-full border-2 border-dashed border-white/80 bg-emerald-950/60 text-white shadow-sm transition-colors group-hover:bg-emerald-950/85 sm:size-12"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </div>
        <span class="mt-1 rounded-full bg-emerald-950/80 px-2 py-0.5 text-[10px] font-semibold text-white/95 sm:text-xs">
          {{ meta.slot }}
        </span>
      </template>
    </button>
  </div>
</template>
