<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { FORMATION_2121, type FormationSlot } from '#shared/constants/formation'
import {
  createEmptyReserves,
  normalizeReserves,
  type LineupReserves,
  type LineupSlots,
  type Player,
} from '#shared/types/playbook'
import SimulationOverlaySvg from '~/components/SimulationOverlaySvg.vue'
import SimulationToolbar from '~/components/SimulationToolbar.vue'
import { useTacticSimulation } from '~/composables/useTacticSimulation'
import {
  getPlayerDisplayName,
  getPlayerInitials,
  getSlotBadgeClass,
} from '~/utils/playerDisplay'

const MIN_ZOOM = 100
const MAX_ZOOM = 200
const ZOOM_STEP = 25

const props = withDefaults(
  defineProps<{
    lineup: LineupSlots
    reserves?: LineupReserves
    players: Player[]
    interactiveEmpty?: boolean
    showControls?: boolean
    showSimulation?: boolean
  }>(),
  {
    reserves: () => createEmptyReserves(),
    interactiveEmpty: true,
    showControls: true,
    showSimulation: true,
  },
)

const emit = defineEmits<{
  selectPlayer: [player: Player, slot: FormationSlot]
  selectEmptySlot: [slot: FormationSlot]
}>()

const zoom = ref(100)
const isFullscreen = ref(false)
const sim = useTacticSimulation()
const tempStarterOverrides = ref<Partial<Record<FormationSlot, string>>>({})

const hasTempSwaps = computed(() =>
  FORMATION_2121.some((meta) => {
    const tempId = tempStarterOverrides.value[meta.slot]
    if (!tempId) return false
    const configuredId = props.lineup[meta.slot]
    const pool = new Set([configuredId, ...(props.reserves?.[meta.slot] ?? [])].filter(Boolean))
    return pool.has(tempId) && tempId !== configuredId
  }),
)

function swapStarterTemporarily(slot: FormationSlot, playerId: string): void {
  const configuredId = props.lineup[slot]
  const next = { ...tempStarterOverrides.value }
  if (playerId === configuredId) {
    delete next[slot]
  } else {
    next[slot] = playerId
  }
  tempStarterOverrides.value = next
}

function resetTempSwaps(): void {
  tempStarterOverrides.value = {}
}

const playerMap = computed(() => {
  const map = new Map<string, Player>()
  for (const player of props.players) {
    map.set(player.id, player)
  }
  return map
})

const normalizedReserves = computed(() => normalizeReserves(props.reserves))

const slotCards = computed(() =>
  FORMATION_2121.map((meta) => {
    const configuredStarterId = props.lineup[meta.slot]
    const configuredReserveIds = normalizedReserves.value[meta.slot]
    const poolIds = [configuredStarterId, ...configuredReserveIds].filter(
      (id): id is string => typeof id === 'string' && id.length > 0 && playerMap.value.has(id),
    )

    const tempId = tempStarterOverrides.value[meta.slot]
    const activeStarterId =
      tempId && poolIds.includes(tempId) ? tempId : (configuredStarterId ?? null)

    const player = activeStarterId ? (playerMap.value.get(activeStarterId) ?? null) : null
    const reservePlayers = poolIds
      .filter((id) => id !== activeStarterId)
      .map((id) => playerMap.value.get(id)!)
      .filter(Boolean)

    const isTempSwapped = Boolean(
      tempId && poolIds.includes(tempId) && tempId !== configuredStarterId,
    )
    const stepPoint = sim.activeMode.value === 'scenario' ? sim.currentStep.value?.players[meta.slot] : null
    const pos = stepPoint ?? { x: meta.x, y: meta.y }
    const isBallHolder =
      sim.activeMode.value === 'scenario' && sim.currentStep.value?.ballHolder === meta.slot
    return { meta, player, reservePlayers, isTempSwapped, pos, isBallHolder }
  }),
)

const canvasStyle = computed(() => {
  if (isFullscreen.value) {
    const scale = zoom.value / 100
    return {
      width: `calc(min(100cqw, calc(100cqh * 1000 / 620)) * ${scale})`,
    }
  }
  return {
    width: `${zoom.value}%`,
  }
})

function zoomIn(): void {
  zoom.value = Math.min(MAX_ZOOM, zoom.value + ZOOM_STEP)
}

function zoomOut(): void {
  zoom.value = Math.max(MIN_ZOOM, zoom.value - ZOOM_STEP)
}

function resetZoom(): void {
  zoom.value = MIN_ZOOM
}

async function toggleFullscreen(): Promise<void> {
  const next = !isFullscreen.value
  isFullscreen.value = next
  if (next) {
    zoom.value = MIN_ZOOM
  }

  if (typeof document === 'undefined') return
  try {
    if (next) {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen()
    }
  } catch {
    // Fallback cleanly to CSS viewport fullscreen (e.g. iOS Safari)
  }
}

function handleNativeFullscreenChange(): void {
  if (typeof document !== 'undefined' && !document.fullscreenElement && isFullscreen.value) {
    isFullscreen.value = false
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isFullscreen.value) {
    isFullscreen.value = false
  }
}

onMounted(() => {
  document.addEventListener('fullscreenchange', handleNativeFullscreenChange)
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('fullscreenchange', handleNativeFullscreenChange)
  window.removeEventListener('keydown', handleKeydown)
  sim.cleanup()
})

function handleSimTrigger(): void {
  sim.menuOpen.value = !sim.menuOpen.value
}

function handleSlotClick(slot: FormationSlot, player: Player | null): void {
  if (sim.activeMode.value === 'zones') {
    sim.selectZoneSlot(slot)
    return
  }

  if (player) {
    if (sim.isPlaying.value) sim.pause()
    emit('selectPlayer', player, slot)
    return
  }

  if (props.interactiveEmpty) {
    if (sim.isPlaying.value) sim.pause()
    emit('selectEmptySlot', slot)
  }
}
</script>

<template>
  <div
    data-pitch-shell
    :class="
      isFullscreen
        ? 'fixed inset-0 z-40 flex flex-col overflow-hidden bg-slate-950 p-2 select-none sm:p-4'
        : 'relative flex w-full flex-col overflow-hidden rounded-2xl border-2 border-emerald-950/30 bg-turf-dark shadow-xl select-none'
    "
  >
    <!-- Floating Zoom & Fullscreen Controls (Top-Left) -->
    <div
      v-if="showControls"
      class="absolute top-2.5 left-2.5 z-20 flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/80 p-1 text-white shadow-lg backdrop-blur-xs"
    >
      <button
        type="button"
        aria-label="Thu nhỏ sân bóng"
        :disabled="zoom <= MIN_ZOOM"
        class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-40"
        @click="zoomOut"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>

      <button
        type="button"
        data-zoom-reset
        aria-label="Đặt lại tỷ lệ 100%"
        class="inline-flex min-h-11 min-w-12 cursor-pointer items-center justify-center rounded-lg px-2 font-display text-xs font-bold tracking-wider text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        @click="resetZoom"
      >
        {{ zoom }}%
      </button>

      <button
        type="button"
        aria-label="Phóng to sân bóng"
        :disabled="zoom >= MAX_ZOOM"
        class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-40"
        @click="zoomIn"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>

      <span class="mx-0.5 h-6 w-px bg-white/20" aria-hidden="true" />

      <button
        type="button"
        data-fullscreen-toggle
        :aria-pressed="isFullscreen"
        :aria-label="isFullscreen ? 'Thu gọn sân bóng' : 'Mở toàn màn hình sân bóng'"
        class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        @click="toggleFullscreen"
      >
        <svg
          v-if="!isFullscreen"
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          aria-hidden="true"
        >
          <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
        </svg>
        <svg
          v-else
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          aria-hidden="true"
        >
          <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
        </svg>
      </button>
    </div>

    <!-- Floating Simulation Trigger (Top-Right, works inside Fullscreen too) -->
    <div v-if="showSimulation" class="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
      <button
        v-if="hasTempSwaps"
        type="button"
        data-reset-temp-swaps
        class="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-amber-300/70 bg-slate-950/85 px-2.5 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-xs transition-colors hover:bg-slate-900"
        title="Khôi phục đội hình đá chính đã lưu"
        @click="resetTempSwaps"
      >
        Đặt lại gốc
      </button>
      <button
        type="button"
        data-sim-trigger
        :aria-expanded="sim.menuOpen.value"
        class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold shadow-lg backdrop-blur-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        :class="
          sim.activeMode.value !== 'idle' || sim.menuOpen.value
            ? 'border-amber-300 bg-amber-400 text-slate-950 hover:bg-amber-300'
            : 'border-white/20 bg-slate-950/80 text-white hover:bg-slate-900'
        "
        @click="handleSimTrigger"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
          <polygon points="6 3 20 12 6 21 6 3" />
        </svg>
        <span>{{ sim.activeMode.value !== 'idle' ? 'Chiến thuật' : 'Mô phỏng' }}</span>
      </button>
    </div>

    <!-- Scrollable Pitch Stage -->
    <div
      data-pitch-stage
      :style="isFullscreen ? { containerType: 'size' } : undefined"
      :class="[
        zoom > 100 ? 'overflow-auto' : 'overflow-hidden',
        isFullscreen ? 'flex min-h-0 w-full flex-1' : 'w-full',
      ]"
    >
      <div
        data-pitch-canvas
        :style="canvasStyle"
        :class="
          isFullscreen
            ? 'relative m-auto aspect-[1000/620] shrink-0 overflow-hidden rounded-2xl border-2 border-emerald-900/60 bg-turf-dark shadow-2xl'
            : 'relative aspect-[1000/620] min-w-full bg-turf-dark'
        "
      >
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

          <g fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="3">
            <rect x="28" y="24" width="944" height="572" rx="6" />
            <line x1="500" y1="24" x2="500" y2="596" />
            <circle cx="500" cy="310" r="74" />
            <circle cx="500" cy="310" r="5" fill="rgba(255,255,255,0.85)" />

            <rect x="28" y="165" width="132" height="290" />
            <rect x="28" y="232" width="52" height="156" />
            <rect x="10" y="262" width="18" height="96" stroke-width="3" />
            <circle cx="118" cy="310" r="4" fill="rgba(255,255,255,0.85)" />
            <path d="M 160 245 A 68 68 0 0 1 160 375" />

            <rect x="840" y="165" width="132" height="290" />
            <rect x="920" y="232" width="52" height="156" />
            <rect x="972" y="262" width="18" height="96" stroke-width="3" />
            <circle cx="882" cy="310" r="4" fill="rgba(255,255,255,0.85)" />
            <path d="M 840 245 A 68 68 0 0 0 840 375" />

            <path d="M 28 42 A 18 18 0 0 0 46 24" />
            <path d="M 954 24 A 18 18 0 0 0 972 42" />
            <path d="M 46 596 A 18 18 0 0 0 28 578" />
            <path d="M 972 578 A 18 18 0 0 0 954 596" />
          </g>

          <!-- Tactical Simulation Overlays (Zones, Pass/Run Arrows, Opponents, Ball) -->
          <SimulationOverlaySvg
            :mode="sim.activeMode.value"
            :selected-zone-slot="sim.selectedZoneSlot.value"
            :step="sim.currentStep.value"
            :show-opponents="sim.effectiveShowOpponents.value"
          />
        </svg>

        <!-- Attack direction hint (bottom-right subtle so it never overlaps top-right trigger) -->
        <div
          class="pointer-events-none absolute right-4 bottom-2.5 hidden items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-medium text-white/90 sm:flex"
          aria-hidden="true"
        >
          <span>Hướng tấn công</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </div>

        <!-- 7 Tactical Nodes (Real Player OR Default Tactical Marker during Simulation) -->
        <template v-for="{ meta, player, reservePlayers, isTempSwapped, pos, isBallHolder } in slotCards" :key="meta.slot">
          <button
            type="button"
            :data-slot="meta.slot"
            :style="{ left: `${pos.x}%`, top: `${pos.y}%` }"
            :aria-label="
              player
                ? `${meta.slot} (${meta.label}): ${player.name}, số áo ${player.number}.`
                : `${meta.slot} (${meta.label}): Chưa có cầu thủ.`
            "
            class="group absolute z-10 flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-xl p-0.5 transition-[left,top,transform] duration-700 ease-out hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none"
            @click="handleSlotClick(meta.slot, player)"
          >
            <template v-if="player">
              <div class="relative">
                <div
                  class="flex size-10 items-center justify-center overflow-hidden rounded-full border-2 shadow-md sm:size-13"
                  :class="[
                    isTempSwapped ? 'border-amber-300' : 'border-white',
                    meta.slot === 'GK' ? 'bg-gk-amber text-white' : 'bg-team-crimson text-white',
                    isBallHolder ? 'ring-4 ring-amber-300' : '',
                  ]"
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

              <div class="mt-1 flex items-center gap-1 rounded-full bg-slate-950/85 py-0.5 pr-2 pl-0.5 text-white shadow-sm">
                <span
                  class="hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide sm:inline"
                  :class="getSlotBadgeClass(meta.slot)"
                >
                  {{ meta.slot }}
                </span>
                <span class="max-w-[70px] truncate pl-1 text-[10px] font-medium leading-tight sm:max-w-[104px] sm:pl-0 sm:text-xs">
                  {{ getPlayerDisplayName(player) }}
                </span>
              </div>
            </template>

            <!-- Default Tactical Token when slot is empty during Simulation -->
            <template v-else-if="sim.activeMode.value !== 'idle'">
              <div
                class="flex size-10 items-center justify-center rounded-full border-2 border-white shadow-md sm:size-12"
                :class="[
                  getSlotBadgeClass(meta.slot),
                  isBallHolder ? 'ring-4 ring-amber-300' : '',
                ]"
              >
                <span class="font-display text-xs font-bold tracking-wider sm:text-sm">
                  {{ meta.slot }}
                </span>
              </div>
              <span class="mt-1 hidden rounded-full bg-slate-950/80 px-2 py-0.5 text-[10px] font-medium text-white/95 sm:inline">
                {{ meta.label }}
              </span>
            </template>

            <!-- Empty + Slot Button in Idle Mode -->
            <template v-else>
              <div
                class="flex size-10 items-center justify-center rounded-full border-2 border-dashed border-white/80 bg-emerald-950/60 text-white shadow-sm transition-colors group-hover:bg-emerald-950/85 sm:size-12"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </div>
              <span
                class="mt-1 rounded-md px-2 py-0.5 text-[10px] font-bold shadow-sm sm:text-xs"
                :class="getSlotBadgeClass(meta.slot)"
              >
                {{ meta.slot }}
              </span>
            </template>
          </button>

          <!-- All Substitute Chips for this Slot (shown in default / zones view; click to swap temporarily) -->
          <div
            v-if="sim.activeMode.value !== 'scenario' && reservePlayers.length > 0"
            :data-slot-reserves="meta.slot"
            :style="{ left: `${pos.x}%`, top: `${pos.y}%` }"
            class="absolute z-10 flex max-w-[165px] -translate-x-1/2 translate-y-9 flex-wrap justify-center gap-1 sm:max-w-[220px] sm:translate-y-11"
          >
            <button
              v-for="sub in reservePlayers"
              :key="sub.id"
              type="button"
              :data-reserve-swap="`${meta.slot}:${sub.id}`"
              :title="`Đổi tạm ${getPlayerDisplayName(sub)} lên đá chính ${meta.slot}`"
              class="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/25 bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-medium text-white/90 shadow-xs backdrop-blur-xs transition-colors hover:border-amber-300 hover:bg-slate-900 hover:text-amber-200 sm:text-[10px]"
              @click.stop="swapStarterTemporarily(meta.slot, sub.id)"
            >
              <span class="font-display font-bold text-amber-300">#{{ sub.number }}</span>
              <span class="max-w-[68px] truncate">{{ getPlayerDisplayName(sub) }}</span>
            </button>
          </div>
        </template>
      </div>
    </div>

    <!-- Bottom Simulation Controls / Zone Legend / Narrative Caption (stays inside Fullscreen!) -->
    <SimulationToolbar
      v-if="showSimulation"
      :active-mode="sim.activeMode.value"
      :selected-tactic="sim.selectedTactic.value"
      :side="sim.side.value"
      :throw-in-zone="sim.throwInZone.value"
      :show-opponents="sim.showOpponents.value"
      :effective-show-opponents="sim.effectiveShowOpponents.value"
      :force-opponents="Boolean(sim.sequence.value?.forceShowOpponents)"
      :selected-zone-slot="sim.selectedZoneSlot.value"
      :current-step="sim.currentStep.value"
      :total-steps="sim.sequence.value?.steps.length ?? 0"
      :step-index="sim.currentStepIndex.value"
      :is-playing="sim.isPlaying.value"
      :playback-speed="sim.playbackSpeed.value"
      :menu-open="sim.menuOpen.value"
      @select-tactic="sim.selectTactic"
      @exit="sim.exitSimulation"
      @set-side="sim.setSide"
      @set-throw-in-zone="sim.setThrowInZone"
      @toggle-opponents="sim.toggleOpponents"
      @select-zone-slot="sim.selectZoneSlot"
      @toggle-play="sim.togglePlay"
      @prev="sim.prevStep"
      @next="sim.nextStep"
      @replay="sim.replayRandom"
      @set-speed="sim.setSpeed"
      @toggle-menu="sim.menuOpen.value = !sim.menuOpen.value"
    />
  </div>
</template>
