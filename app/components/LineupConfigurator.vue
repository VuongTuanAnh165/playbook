<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  FORMATION_2121,
  FORMATION_SLOTS,
  type FormationSlot,
} from '#shared/constants/formation'
import {
  createEmptyReserves,
  normalizeReserves,
  type LineupReserves,
  type LineupSlots,
  type Player,
} from '#shared/types/playbook'
import {
  countAssignedSlots,
  getPlayerDisplayName,
  getSlotBadgeClass,
  isPlayerAssignedAnywhere,
} from '~/utils/playerDisplay'

const props = withDefaults(
  defineProps<{
    lineup: LineupSlots
    reserves?: LineupReserves
    players: Player[]
    saving: boolean
    highlightedSlot?: FormationSlot | null
  }>(),
  {
    reserves: () => createEmptyReserves(),
    highlightedSlot: null,
  },
)

const emit = defineEmits<{
  save: [slots: LineupSlots, reserves: LineupReserves]
}>()

const draft = ref<LineupSlots>({ ...props.lineup })
const draftReserves = ref<LineupReserves>(normalizeReserves(props.reserves))

watch(
  () => props.lineup,
  (next) => {
    draft.value = { ...next }
  },
  { deep: true },
)

watch(
  () => props.reserves,
  (next) => {
    draftReserves.value = normalizeReserves(next)
  },
  { deep: true },
)

const playerMap = computed(() => {
  const map = new Map<string, Player>()
  for (const player of props.players) {
    map.set(player.id, player)
  }
  return map
})

const starterCount = computed(() => countAssignedSlots(draft.value))
const reserveCount = computed(() =>
  FORMATION_SLOTS.reduce((sum, slot) => sum + draftReserves.value[slot].length, 0),
)

const isDirty = computed(() =>
  FORMATION_SLOTS.some((slot) => {
    if (draft.value[slot] !== props.lineup[slot]) return true
    const currentSubs = props.reserves?.[slot] ?? []
    const nextSubs = draftReserves.value[slot]
    if (currentSubs.length !== nextSubs.length) return true
    return nextSubs.some((id, idx) => currentSubs[idx] !== id)
  }),
)

function availablePlayersForSlot(slot: FormationSlot): Player[] {
  return props.players.filter(
    (player) => !isPlayerAssignedAnywhere(draft.value, draftReserves.value, player.id, slot),
  )
}

function availableReservesForSlot(slot: FormationSlot): Player[] {
  return props.players.filter(
    (player) =>
      draft.value[slot] !== player.id
      && !draftReserves.value[slot].includes(player.id)
      && !isPlayerAssignedAnywhere(draft.value, draftReserves.value, player.id, slot),
  )
}

function assignSlot(targetSlot: FormationSlot, rawValue: string): void {
  const playerId = rawValue.trim() ? rawValue : null
  const next: LineupSlots = { ...draft.value }
  const nextReserves = normalizeReserves(draftReserves.value)

  if (playerId) {
    for (const slot of FORMATION_SLOTS) {
      if (next[slot] === playerId) {
        next[slot] = null
      }
      if (nextReserves[slot].includes(playerId)) {
        nextReserves[slot] = nextReserves[slot].filter((id) => id !== playerId)
      }
    }
  }

  next[targetSlot] = playerId
  draft.value = next
  draftReserves.value = nextReserves
}

function clearSlot(slot: FormationSlot): void {
  draft.value = { ...draft.value, [slot]: null }
}

function addReserve(slot: FormationSlot, rawValue: string): void {
  const playerId = rawValue.trim()
  if (!playerId) return
  if (draft.value[slot] === playerId || draftReserves.value[slot].includes(playerId)) return
  if (isPlayerAssignedAnywhere(draft.value, draftReserves.value, playerId, slot)) return

  const nextReserves = normalizeReserves(draftReserves.value)
  nextReserves[slot] = [...nextReserves[slot], playerId]
  draftReserves.value = nextReserves
}

function removeReserve(slot: FormationSlot, playerId: string): void {
  const nextReserves = normalizeReserves(draftReserves.value)
  nextReserves[slot] = nextReserves[slot].filter((id) => id !== playerId)
  draftReserves.value = nextReserves
}

function handleSelectChange(slot: FormationSlot, event: Event): void {
  const target = event.target as HTMLSelectElement
  assignSlot(slot, target.value)
}

function handleAddReserveChange(slot: FormationSlot, event: Event): void {
  const target = event.target as HTMLSelectElement
  addReserve(slot, target.value)
  target.value = ''
}

function handleSave(): void {
  emit('save', { ...draft.value }, normalizeReserves(draftReserves.value))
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
            {{ starterCount }}/7 chính · {{ reserveCount }} dự bị
          </span>
        </div>
        <p class="mt-0.5 text-xs text-ink-muted">
          Chọn cầu thủ đá chính & dự bị cho từng vị trí; người đã xếp chính hoặc dự bị ở vị trí khác sẽ được ẩn. Lưu công khai tối đa 2 lần / 2 giờ (Admin không giới hạn).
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
        class="flex flex-col gap-2.5 rounded-xl border p-3 transition-colors"
        :class="
          highlightedSlot === meta.slot
            ? 'border-team-crimson bg-rose-50/40'
            : 'border-slate-200 bg-slate-50/70'
        "
      >
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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

        <div class="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2">
          <span class="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Dự bị:
          </span>

          <span
            v-for="subId in draftReserves[meta.slot]"
            :key="subId"
            :data-reserve-chip="`${meta.slot}:${subId}`"
            class="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-ink"
          >
            <template v-if="playerMap.get(subId)">
              #{{ playerMap.get(subId)!.number }} {{ getPlayerDisplayName(playerMap.get(subId)!) }}
            </template>
            <button
              type="button"
              :data-reserve-remove="`${meta.slot}:${subId}`"
              :aria-label="`Gỡ dự bị khỏi vị trí ${meta.slot}`"
              class="ml-0.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-rose-100 hover:text-rose-700"
              @click="removeReserve(meta.slot, subId)"
            >
              ×
            </button>
          </span>

          <select
            :data-reserve-add="meta.slot"
            :aria-label="`Thêm cầu thủ dự bị cho ${meta.slot}`"
            class="min-h-8 rounded-lg border border-dashed border-slate-300 bg-white px-2.5 text-xs text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
            @change="handleAddReserveChange(meta.slot, $event)"
          >
            <option value="">+ Thêm dự bị...</option>
            <option
              v-for="player in availableReservesForSlot(meta.slot)"
              :key="player.id"
              :value="player.id"
            >
              #{{ player.number }} {{ player.name }}{{ player.nickname ? ` (${player.nickname})` : '' }} — {{ player.preferredPosition }}
            </option>
          </select>
        </div>
      </div>
    </div>
  </section>
</template>
