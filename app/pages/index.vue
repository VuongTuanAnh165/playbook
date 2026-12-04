<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useState } from '#imports'
import { FORMATION_SLOTS, type FormationSlot } from '#shared/constants/formation'
import {
  normalizeReserves,
  type AiBioRequest,
  type CreatePlayerInput,
  type LineupReserves,
  type LineupSlots,
  type Player,
} from '#shared/types/playbook'
import {
  countAssignedSlots,
  findAssignedSlot,
  getPlayerDisplayName,
  getPlayerInitials,
  getSlotBadgeClass,
} from '~/utils/playerDisplay'

const route = useRoute()
const {
  squad,
  loading,
  error,
  adminUnlocked,
  initSquad,
  syncWithMeta,
  addPlayer,
  saveLineup,
  unlockAdmin,
  lockAdmin,
  updatePlayer,
  deletePlayer,
  suggestPlayerBio,
  extractErrorMessage,
} = useSquadStore()

await initSquad()

const drawerOpen = useState<boolean>('playbook-drawer-open', () => false)
const addPlayerSignal = useState<number>('playbook-add-player-signal', () => 0)

const selectedPlayer = ref<Player | null>(null)
const selectedSlot = ref<FormationSlot | null>(null)
const assignModalSlot = ref<FormationSlot | null>(null)
const pendingSlotAfterCreate = ref<FormationSlot | null>(null)

const formModalOpen = ref(false)
const editingPlayer = ref<Player | null>(null)
const formServerError = ref<string | null>(null)

const savingLineup = ref(false)
const savingPlayer = ref(false)
const aiLoading = ref(false)
const deleteTarget = ref<Player | null>(null)
const deletingPlayer = ref(false)
const statusMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

const highlightedSlot = computed<FormationSlot | null>(() => {
  const raw = route.query.slot
  if (typeof raw === 'string' && (FORMATION_SLOTS as readonly string[]).includes(raw)) {
    return raw as FormationSlot
  }
  return null
})

onMounted(() => {
  void syncWithMeta()
  if (route.query.drawer === '1') {
    drawerOpen.value = true
  } else if (highlightedSlot.value) {
    assignModalSlot.value = highlightedSlot.value
  }
})

watch(addPlayerSignal, () => {
  openCreateModal(null)
})

const starterCount = computed(() => countAssignedSlots(squad.value.lineup))

function showNotice(type: 'success' | 'error', text: string): void {
  statusMessage.value = { type, text }
}

function openPlayerModal(player: Player, slot: FormationSlot | null): void {
  selectedPlayer.value = player
  selectedSlot.value = slot ?? findAssignedSlot(squad.value.lineup, player.id)
}

function closeDetailModal(): void {
  selectedPlayer.value = null
  selectedSlot.value = null
}

function openCreateModal(targetSlot: FormationSlot | null = null): void {
  editingPlayer.value = null
  pendingSlotAfterCreate.value = targetSlot
  formServerError.value = null
  assignModalSlot.value = null
  formModalOpen.value = true
}

function openEditModal(player: Player): void {
  closeDetailModal()
  editingPlayer.value = player
  pendingSlotAfterCreate.value = null
  formServerError.value = null
  formModalOpen.value = true
}

async function assignPlayerToSlot(slot: FormationSlot, playerId: string | null): Promise<void> {
  savingLineup.value = true
  try {
    const next: LineupSlots = { ...squad.value.lineup }
    const nextReserves = normalizeReserves(squad.value.reserves)
    if (playerId) {
      for (const s of FORMATION_SLOTS) {
        if (next[s] === playerId) next[s] = null
        if (nextReserves[s].includes(playerId)) {
          nextReserves[s] = nextReserves[s].filter((id) => id !== playerId)
        }
      }
    }
    next[slot] = playerId
    await saveLineup(next, nextReserves)
    assignModalSlot.value = null
    closeDetailModal()
    showNotice('success', playerId ? `Đã xếp cầu thủ vào vị trí ${slot}.` : `Đã gỡ vị trí ${slot}.`)
  } catch (err) {
    showNotice('error', extractErrorMessage(err, 'Không cập nhật được vị trí trên sân.'))
  } finally {
    savingLineup.value = false
  }
}

async function assignReserveToSlot(slot: FormationSlot, playerId: string, add: boolean): Promise<void> {
  savingLineup.value = true
  try {
    const next: LineupSlots = { ...squad.value.lineup }
    const nextReserves = normalizeReserves(squad.value.reserves)
    if (add) {
      for (const s of FORMATION_SLOTS) {
        if (next[s] === playerId) next[s] = null
        nextReserves[s] = nextReserves[s].filter((id) => id !== playerId)
      }
      nextReserves[slot] = [...nextReserves[slot], playerId]
    } else {
      nextReserves[slot] = nextReserves[slot].filter((id) => id !== playerId)
    }
    await saveLineup(next, nextReserves)
    showNotice('success', add ? `Đã thêm dự bị cho vị trí ${slot}.` : `Đã gỡ dự bị khỏi vị trí ${slot}.`)
  } catch (err) {
    showNotice('error', extractErrorMessage(err, 'Không cập nhật được cầu thủ dự bị.'))
  } finally {
    savingLineup.value = false
  }
}

async function handleSaveLineup(slots: LineupSlots, reserves: LineupReserves): Promise<void> {
  savingLineup.value = true
  try {
    await saveLineup(slots, reserves)
    showNotice('success', 'Đã lưu đội hình 2-1-2-1.')
  } catch (err) {
    showNotice('error', extractErrorMessage(err, 'Không lưu được đội hình.'))
  } finally {
    savingLineup.value = false
  }
}

async function handleSubmitPlayer(payload: CreatePlayerInput): Promise<void> {
  savingPlayer.value = true
  formServerError.value = null
  try {
    if (editingPlayer.value) {
      await updatePlayer(editingPlayer.value.id, payload)
      formModalOpen.value = false
      showNotice('success', `Đã cập nhật hồ sơ ${payload.name}.`)
      return
    }

    const created = await addPlayer(payload)
    const autoSlot = pendingSlotAfterCreate.value
    pendingSlotAfterCreate.value = null
    formModalOpen.value = false

    if (autoSlot) {
      await assignPlayerToSlot(autoSlot, created.id)
    } else {
      showNotice('success', `Đã thêm ${payload.name} vào danh sách đội.`)
    }
  } catch (err) {
    formServerError.value = extractErrorMessage(err, 'Không lưu được thông tin cầu thủ.')
  } finally {
    savingPlayer.value = false
  }
}

async function handleSuggestAi(draft: AiBioRequest, onResult: (bio: string) => void): Promise<void> {
  aiLoading.value = true
  formServerError.value = null
  try {
    const res = await suggestPlayerBio(draft)
    onResult(res.bio)
  } catch (err) {
    formServerError.value = extractErrorMessage(
      err,
      'AI hiện chưa sẵn sàng, bạn có thể tự nhập mô tả ngắn.',
    )
  } finally {
    aiLoading.value = false
  }
}

async function handleUnlockAdmin(key: string): Promise<void> {
  try {
    await unlockAdmin(key)
    showNotice('success', 'Đã mở khóa chế độ Quản trị.')
  } catch (err) {
    showNotice('error', extractErrorMessage(err, 'Mã quản trị không đúng.'))
  }
}

async function confirmDeletePlayer(): Promise<void> {
  if (!deleteTarget.value) return
  deletingPlayer.value = true
  try {
    const name = deleteTarget.value.name
    await deletePlayer(deleteTarget.value.id)
    deleteTarget.value = null
    showNotice('success', `Đã xóa cầu thủ ${name}.`)
  } catch (err) {
    showNotice('error', extractErrorMessage(err, 'Không xóa được cầu thủ.'))
  } finally {
    deletingPlayer.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4 px-4 py-4 sm:px-6 sm:py-6">
    <!-- Compact Top Bar -->
    <section class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs">
      <div class="space-y-0.5">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="font-display text-2xl font-bold tracking-wide text-ink sm:text-3xl">
            ĐỘI HÌNH RA SÂN 2-1-2-1
          </h1>
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-turf-dark">
            {{ starterCount }}/7 vị trí
          </span>
        </div>
        <p class="text-xs text-ink-muted sm:text-sm">
          Bấm vào cầu thủ để xem chi tiết, bấm vào dấu + trên sân để chọn người ngay tại chỗ.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
          @click="drawerOpen = true"
        >
          <span>Mở bảng xếp đội hình</span>
        </button>
      </div>
    </section>

    <div
      v-if="error || statusMessage"
      role="status"
      aria-live="polite"
      class="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium"
      :class="
        error || statusMessage?.type === 'error'
          ? 'border-rose-200 bg-rose-50 text-rose-900'
          : 'border-emerald-200 bg-emerald-50 text-turf-dark'
      "
    >
      <span>{{ error || statusMessage?.text }}</span>
      <button
        v-if="statusMessage"
        type="button"
        aria-label="Ẩn thông báo"
        class="min-h-8 min-w-8 cursor-pointer rounded-lg px-2 text-xs font-semibold hover:bg-black/5"
        @click="statusMessage = null"
      >
        Đóng
      </button>
    </div>

    <div
      v-if="loading && squad.players.length === 0"
      class="aspect-[1000/620] w-full animate-pulse rounded-2xl bg-emerald-900/20"
    />

    <TacticalPitch
      v-else
      :lineup="squad.lineup"
      :reserves="squad.reserves"
      :players="squad.players"
      :show-controls="true"
      @select-player="openPlayerModal"
      @select-empty-slot="(slot) => (assignModalSlot = slot)"
    />

    <!-- Empty onboarding strip -->
    <section
      v-if="!loading && squad.players.length === 0"
      class="rounded-2xl border border-dashed border-slate-300 bg-surface p-5 text-center"
    >
      <h2 class="text-base font-semibold text-ink">Đội bóng chưa có cầu thủ nào</h2>
      <p class="mt-1 text-sm text-ink-muted">
        Các chị em bấm nút bên dưới hoặc bấm thẳng vào dấu + trên sân để thêm cầu thủ và xếp chỗ ngay.
      </p>
      <button
        type="button"
        class="mt-3 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-team-crimson px-5 text-sm font-semibold text-white hover:bg-team-crimson-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-team-crimson"
        @click="openCreateModal(null)"
      >
        + Thêm cầu thủ đầu tiên
      </button>
    </section>

    <!-- Registered squad strip -->
    <section v-else class="rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-bold uppercase tracking-wide text-ink">
          Danh sách đội đã đăng ký ({{ squad.players.length }})
        </h2>
        <button
          type="button"
          class="min-h-9 cursor-pointer rounded-lg px-2 text-xs font-semibold text-turf-dark hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
          @click="drawerOpen = true"
        >
          Mở danh sách &amp; xếp chỗ →
        </button>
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
            class="rounded-md px-1.5 py-0.5 text-[11px] font-bold"
            :class="getSlotBadgeClass(findAssignedSlot(squad.lineup, player.id)!)"
          >
            {{ findAssignedSlot(squad.lineup, player.id) }}
          </span>
        </button>
      </div>
    </section>

    <!-- Slide-over Sidebar Drawer -->
    <SquadDrawer
      :open="drawerOpen"
      :lineup="squad.lineup"
      :reserves="squad.reserves"
      :players="squad.players"
      :saving-lineup="savingLineup"
      :admin-unlocked="adminUnlocked"
      :highlighted-slot="highlightedSlot"
      @close="drawerOpen = false"
      @save-lineup="handleSaveLineup"
      @add-player="openCreateModal(null)"
      @view-player="(p) => openPlayerModal(p, findAssignedSlot(squad.lineup, p.id))"
      @edit-player="openEditModal"
      @delete-player="(p) => (deleteTarget = p)"
      @unlock-admin="handleUnlockAdmin"
      @lock-admin="lockAdmin"
    />

    <!-- Quick Assign Player to Slot Modal -->
    <SlotAssignModal
      :open="assignModalSlot !== null"
      :target-slot="assignModalSlot"
      :lineup="squad.lineup"
      :reserves="squad.reserves"
      :players="squad.players"
      :saving="savingLineup"
      @close="assignModalSlot = null"
      @assign="assignPlayerToSlot"
      @assign-reserve="assignReserveToSlot"
      @add-new="(slot) => openCreateModal(slot)"
    />

    <!-- Player Detail Modal -->
    <PlayerDetailModal
      :open="selectedPlayer !== null"
      :player="selectedPlayer"
      :assigned-slot="selectedSlot"
      :can-manage-slot="true"
      :admin-unlocked="adminUnlocked"
      @close="closeDetailModal"
      @swap-slot="(slot) => { closeDetailModal(); assignModalSlot = slot }"
      @unassign-slot="(slot) => assignPlayerToSlot(slot, null)"
      @edit-player="openEditModal"
    />

    <!-- Add / Edit Player Modal -->
    <PlayerFormModal
      :open="formModalOpen"
      :initial-player="editingPlayer"
      :saving="savingPlayer"
      :ai-loading="aiLoading"
      :server-error="formServerError"
      @close="formModalOpen = false"
      @submit="handleSubmitPlayer"
      @suggest-ai="handleSuggestAi"
    />

    <!-- Confirm Delete Modal -->
    <Teleport to="body">
      <div
        v-if="deleteTarget"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        @click.self="deleteTarget = null"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          class="w-full max-w-sm rounded-2xl border border-slate-200 bg-surface p-5 shadow-2xl"
          @keydown.escape="deleteTarget = null"
        >
          <h2 id="confirm-delete-title" class="text-lg font-bold text-ink">
            Xác nhận xóa cầu thủ?
          </h2>
          <p class="mt-2 text-sm text-ink-muted">
            Xóa <span class="font-semibold text-ink">{{ deleteTarget.name }}</span> sẽ gỡ cầu thủ này khỏi danh sách đội và vị trí trên sân (nếu đang đá chính).
          </p>
          <div class="mt-5 flex justify-end gap-2.5">
            <button
              type="button"
              class="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-ink hover:bg-slate-50"
              @click="deleteTarget = null"
            >
              Hủy
            </button>
            <button
              type="button"
              :disabled="deletingPlayer"
              class="min-h-11 cursor-pointer rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              @click="confirmDeletePlayer"
            >
              {{ deletingPlayer ? 'Đang xóa...' : 'Xóa cầu thủ' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
