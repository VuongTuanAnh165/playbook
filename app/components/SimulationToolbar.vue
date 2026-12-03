<script setup lang="ts">
import { computed } from 'vue'
import { FORMATION_SLOTS, type FormationSlot } from '#shared/constants/formation'
import { ACTIVITY_ZONES, TACTIC_CATALOG } from '#shared/tactics/zones'
import type { PitchSide, TacticId, TacticStep, ThrowInZone } from '#shared/types/tactics'
import { getSlotBadgeClass, getSlotMeta } from '~/utils/playerDisplay'

const props = defineProps<{
  activeMode: 'idle' | 'zones' | 'scenario'
  selectedTactic: TacticId | null
  side: PitchSide
  throwInZone: ThrowInZone
  showOpponents: boolean
  effectiveShowOpponents: boolean
  forceOpponents: boolean
  selectedZoneSlot: FormationSlot | null
  currentStep: TacticStep | null
  totalSteps: number
  stepIndex: number
  isPlaying: boolean
  playbackSpeed: 1 | 0.7
  menuOpen: boolean
}>()

const emit = defineEmits<{
  selectTactic: [id: TacticId]
  exit: []
  setSide: [side: PitchSide]
  setThrowInZone: [zone: ThrowInZone]
  toggleOpponents: []
  selectZoneSlot: [slot: FormationSlot | null]
  togglePlay: []
  prev: []
  next: []
  replay: []
  setSpeed: [speed: 1 | 0.7]
  toggleMenu: []
}>()

const activeOption = computed(() =>
  TACTIC_CATALOG.find((item) => item.id === props.selectedTactic) ?? null,
)

const activeZoneMeta = computed(() =>
  props.selectedZoneSlot ? ACTIVITY_ZONES[props.selectedZoneSlot] : null,
)
</script>

<template>
  <div
    v-if="activeMode !== 'idle' || menuOpen"
    class="shrink-0 border-t border-white/15 bg-slate-900/95 px-3 py-2.5 text-white backdrop-blur-xs sm:px-4"
  >
    <!-- Scenario Selector Drawer/Menu -->
    <div v-if="menuOpen" class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs font-bold uppercase tracking-wide text-amber-300">
          Chọn bài mô phỏng chiến thuật 7 người
        </p>
        <button
          type="button"
          class="min-h-9 cursor-pointer rounded-lg px-2.5 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
          @click="activeMode === 'idle' ? emit('exit') : emit('toggleMenu')"
        >
          Đóng
        </button>
      </div>

      <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
        <button
          v-for="item in TACTIC_CATALOG"
          :key="item.id"
          type="button"
          :data-tactic-option="item.id"
          class="flex min-h-11 cursor-pointer flex-col items-start justify-center rounded-xl border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          :class="
            selectedTactic === item.id
              ? 'border-amber-400 bg-amber-400/20 text-white'
              : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
          "
          @click="emit('selectTactic', item.id)"
        >
          <span class="text-xs font-bold leading-tight">{{ item.label }}</span>
        </button>
      </div>
    </div>

    <!-- Mode: Activity Zones -->
    <div v-else-if="activeMode === 'zones'" class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="min-h-9 cursor-pointer rounded-lg px-2.5 text-xs font-semibold transition-colors"
            :class="selectedZoneSlot === null ? 'bg-white text-ink' : 'bg-white/10 text-slate-200 hover:bg-white/20'"
            @click="emit('selectZoneSlot', null)"
          >
            Tất cả 7 vùng
          </button>
          <button
            v-for="slot in FORMATION_SLOTS"
            :key="slot"
            type="button"
            :data-zone-pill="slot"
            class="min-h-9 cursor-pointer rounded-lg px-2.5 font-display text-xs font-bold transition-colors"
            :class="
              selectedZoneSlot === slot
                ? `${getSlotBadgeClass(slot)} ring-2 ring-white`
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            "
            @click="emit('selectZoneSlot', slot)"
          >
            {{ slot }}
          </button>
        </div>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="min-h-9 cursor-pointer rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20"
            @click="emit('toggleMenu')"
          >
            Đổi bài
          </button>
          <button
            type="button"
            data-sim-exit
            class="min-h-9 cursor-pointer rounded-lg bg-rose-600/90 px-2.5 text-xs font-semibold text-white hover:bg-rose-600"
            @click="emit('exit')"
          >
            Thoát
          </button>
        </div>
      </div>

      <div class="rounded-xl bg-white/10 px-3 py-2 text-xs sm:text-sm">
        <template v-if="activeZoneMeta && selectedZoneSlot">
          <p class="font-bold text-amber-300">
            {{ selectedZoneSlot }} — {{ getSlotMeta(selectedZoneSlot).label }}:
            <span class="font-normal text-white">{{ activeZoneMeta.summary }}</span>
          </p>
          <p class="mt-0.5 text-xs text-slate-200">
            Mẹo cho chị em: {{ activeZoneMeta.tips }}
          </p>
        </template>
        <p v-else class="text-slate-200">
          Đang hiện cả 7 vùng hoạt động theo màu tuyến (Vàng: GK, Xanh dương: Trung vệ, Xanh lá: Tiền vệ, Đỏ: Tiền đạo). Bấm vào từng vị trí để xem hướng dẫn riêng.
        </p>
      </div>
    </div>

    <!-- Mode: Animated Scenario -->
    <div v-else-if="activeMode === 'scenario' && currentStep" class="space-y-2">
      <!-- Row 1: Sub-options + Mode controls -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="rounded-lg bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-950">
            Bước {{ stepIndex + 1 }}/{{ totalSteps }}
          </span>
          <span
            v-if="currentStep.isGoal"
            class="rounded-lg bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white"
          >
            GHI BÀN!
          </span>
          <span
            v-else-if="currentStep.isIntercept"
            class="rounded-lg bg-sky-500 px-2 py-0.5 text-[11px] font-bold text-slate-950"
          >
            CẮT BÓNG!
          </span>

          <!-- Throw-in zone sub-options -->
          <template v-if="activeOption?.supportsThrowInZone">
            <button
              v-for="z in [
                { id: 'own-half', label: 'Sân nhà' },
                { id: 'opp-mid', label: 'Giữa sân' },
                { id: 'opp-final', label: 'Cuối sân' },
              ] as const"
              :key="z.id"
              type="button"
              :data-throwin-zone="z.id"
              class="min-h-8 cursor-pointer rounded-lg px-2 text-[11px] font-semibold"
              :class="throwInZone === z.id ? 'bg-white text-ink' : 'bg-white/10 text-slate-200 hover:bg-white/20'"
              @click="emit('setThrowInZone', z.id)"
            >
              {{ z.label }}
            </button>
          </template>

          <!-- Side Left / Right sub-options -->
          <template v-if="activeOption?.supportsSide">
            <button
              type="button"
              data-side="left"
              class="min-h-8 cursor-pointer rounded-lg px-2 text-[11px] font-semibold"
              :class="side === 'left' ? 'bg-sky-400 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'"
              @click="emit('setSide', 'left')"
            >
              Trái
            </button>
            <button
              type="button"
              data-side="right"
              class="min-h-8 cursor-pointer rounded-lg px-2 text-[11px] font-semibold"
              :class="side === 'right' ? 'bg-sky-400 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'"
              @click="emit('setSide', 'right')"
            >
              Phải
            </button>
          </template>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            :disabled="forceOpponents"
            :aria-pressed="effectiveShowOpponents"
            class="min-h-8 cursor-pointer rounded-lg border px-2 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-75"
            :class="
              effectiveShowOpponents
                ? 'border-indigo-300 bg-indigo-500/30 text-white'
                : 'border-white/20 bg-white/5 text-slate-300'
            "
            @click="emit('toggleOpponents')"
          >
            {{ forceOpponents ? 'Đối thủ: Luôn hiện' : effectiveShowOpponents ? 'Ẩn đối thủ' : 'Hiện đối thủ' }}
          </button>

          <button
            type="button"
            class="min-h-8 cursor-pointer rounded-lg border border-white/20 bg-white/10 px-2 text-[11px] font-semibold text-white hover:bg-white/20"
            @click="emit('setSpeed', playbackSpeed === 1 ? 0.7 : 1)"
          >
            {{ playbackSpeed === 0.7 ? 'Chậm 0.7x' : 'Tốc độ 1x' }}
          </button>

          <button
            type="button"
            class="min-h-8 cursor-pointer rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20"
            @click="emit('toggleMenu')"
          >
            Đổi bài
          </button>
          <button
            type="button"
            data-sim-exit
            class="min-h-8 cursor-pointer rounded-lg bg-rose-600/90 px-2.5 text-[11px] font-semibold text-white hover:bg-rose-600"
            @click="emit('exit')"
          >
            Thoát
          </button>
        </div>
      </div>

      <!-- Row 2: Caption + Playback Buttons -->
      <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div class="min-w-0 flex-1 rounded-xl bg-white/10 px-3 py-2">
          <p class="text-xs font-bold text-amber-300 sm:text-sm">
            {{ currentStep.title }}
          </p>
          <p class="mt-0.5 text-xs leading-snug text-slate-100">
            {{ currentStep.description }}
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-sim-prev
            :disabled="stepIndex <= 0"
            aria-label="Bước trước"
            class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
            @click="emit('prev')"
          >
            Trước
          </button>

          <button
            type="button"
            data-sim-play-toggle
            class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-amber-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            @click="emit('togglePlay')"
          >
            {{ isPlaying ? 'Tạm dừng' : 'Phát tiếp' }}
          </button>

          <button
            type="button"
            data-sim-next
            :disabled="stepIndex >= totalSteps - 1"
            aria-label="Bước tiếp theo"
            class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
            @click="emit('next')"
          >
            Sau
          </button>

          <button
            type="button"
            data-sim-replay
            aria-label="Chạy lại kịch bản ngẫu nhiên"
            class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/35"
            @click="emit('replay')"
          >
            Đổi nhánh
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
