<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  FORMATION_2121,
  FORMATION_SLOTS,
  type FormationSlot,
} from '#shared/constants/formation'
import type { LineupSlots, Player } from '#shared/types/playbook'
import { countAssignedSlots, getSlotBadgeClass } from '~/utils/playerDisplay'

const props = withDefaults(
  defineProps<{
    lineup: LineupSlots
    players: Player[]
    saving: boolean
    highlightedSlot?: FormationSlot | null
  }>(),
  {
    highlightedSlot: null,
  },
)

const emit = defineEmits<{
  save: [slots: LineupSlots]
}>()

const draft = ref<LineupSlots>({ ...props.lineup })

watch(
  () => props.lineup,
  (next) => {
    draft.value = { ...next }
  },
  { deep: true },
)

const starterCount = computed(() => countAssignedSlots(draft.value))

const isDirty = computed(() =>
  FORMATION_SLOTS.some((slot) => draft.value[slot] !== props.lineup[slot]),
)

function availablePlayersForSlot(slot: FormationSlot): Player[] {
  const takenElsewhere = new Set(
    FORMATION_SLOTS.filter((other) => other !== slot)
      .map((other) => draft.value[other])
      .filter((id): id is string => id !== null),
  )
  return props.players.filter((player) => !takenElsewhere.has(player.id))
}

function assignSlot(targetSlot: FormationSlot, rawValue: string): void {
  const playerId = rawValue.trim() ? rawValue : null
  const next: LineupSlots = { ...draft.value }

  if (playerId) {
    for (const slot of FORMATION_SLOTS) {
      if (next[slot] === playerId) {
        next[slot] = null
      }
    }
  }

  next[targetSlot] = playerId
  draft.value = next
}

function clearSlot(slot: FormationSlot): void {
  draft.value = { ...draft.value, [slot]: null }
}

function handleSelectChange(slot: FormationSlot, event: Event): void {
  const target = event.target as HTMLSelectElement
  assignSlot(slot, target.value)
}

function handleSave(): void {
  emit('save', { ...draft.value })
}
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs sm:p-5">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
      <div>
        <div class="flex items-center gap-2">
          <h2 class="font-display text-xl font-bold tracking-wide text-ink">
            XẾP ĐỘI HÌNH 2-1-2-1
          </h2>
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-turf-dark">
            {{ starterCount }}/7
          </span>
        </div>
        <p class="mt-0.5 text-xs text-ink-muted">
          Chọn cầu thủ cho từng vị trí; người đã xếp ở vị trí khác sẽ được ẩn khỏi danh sách. Lưu công khai tối đa 2 lần / 2 giờ (Admin không giới hạn).
        </p>
      </div>

      <button
        type="button"
        data-save-lineup
        :disabled="saving || !isDirty"
        :aria-busy="saving"
        class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-turf-dark px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark disabled:cursor-not-allowed disabled:opacity-50"
        @click="handleSave"
      >
        {{ saving ? 'Đang lưu...' : isDirty ? 'Lưu đội hình' : 'Đã đồng bộ' }}
      </button>
    </div>

    <div class="mt-4 space-y-2.5">
      <div
        v-for="meta in FORMATION_2121"
        :key="meta.slot"
        class="flex flex-col gap-2 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between"
        :class="
          highlightedSlot === meta.slot
            ? 'border-team-crimson bg-rose-50/40'
            : 'border-slate-200 bg-slate-50/70'
        "
      >
        <div class="min-w-0 sm:w-44">
          <label :for="`slot-select-${meta.slot}`" class="flex items-center gap-2 text-sm font-bold text-ink">
            <span
              class="inline-flex min-w-11 justify-center rounded-lg px-2 py-0.5 font-display text-xs font-bold"
              :class="getSlotBadgeClass(meta.slot)"
            >
              {{ meta.slot }}
            </span>
            <span class="truncate">{{ meta.label }}</span>
          </label>
          <p class="mt-0.5 truncate text-xs text-ink-muted">
            {{ meta.shortHint }}
          </p>
        </div>

        <div class="flex flex-1 items-center gap-2">
          <select
            :id="`slot-select-${meta.slot}`"
            :data-slot-select="meta.slot"
            :value="draft[meta.slot] ?? ''"
            class="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
            @change="handleSelectChange(meta.slot, $event)"
          >
            <option value="">-- Chưa xếp cầu thủ --</option>
            <option
              v-for="player in availablePlayersForSlot(meta.slot)"
              :key="player.id"
              :value="player.id"
            >
              #{{ player.number }} {{ player.name }}{{ player.nickname ? ` (${player.nickname})` : '' }} — {{ player.preferredPosition }}
            </option>
          </select>

          <button
            v-if="draft[meta.slot]"
            type="button"
            :data-slot-clear="meta.slot"
            :aria-label="`Bỏ cầu thủ khỏi vị trí ${meta.slot}`"
            class="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-ink-muted transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            @click="clearSlot(meta.slot)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
