<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { FORMATION_SLOTS, type FormationSlot } from '#shared/constants/formation'
import type { AiBioRequest, CreatePlayerInput, LineupSlots, Player } from '#shared/types/playbook'
import { findAssignedSlot } from '~/utils/playerDisplay'

const route = useRoute()
const {
  squad,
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

onMounted(() => {
  void syncWithMeta()
})

const highlightedSlot = computed<FormationSlot | null>(() => {
  const raw = route.query.slot
  if (typeof raw === 'string' && (FORMATION_SLOTS as readonly string[]).includes(raw)) {
    return raw as FormationSlot
  }
  return null
})

const activeMobileTab = ref<'lineup' | 'roster'>('lineup')
const savingLineup = ref(false)
const savingPlayer = ref(false)
const aiLoading = ref(false)
const adminInput = ref('')
const adminBusy = ref(false)
const statusMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

const formModalOpen = ref(false)
const editingPlayer = ref<Player | null>(null)
const formServerError = ref<string | null>(null)

const detailPlayer = ref<Player | null>(null)
const deleteTarget = ref<Player | null>(null)
const deletingPlayer = ref(false)

function openCreateModal(): void {
  editingPlayer.value = null
  formServerError.value = null
  formModalOpen.value = true
}

function openEditModal(player: Player): void {
  editingPlayer.value = player
  formServerError.value = null
  formModalOpen.value = true
}

async function handleSaveLineup(slots: LineupSlots): Promise<void> {
  savingLineup.value = true
  statusMessage.value = null
  try {
    await saveLineup(slots)
    statusMessage.value = { type: 'success', text: 'Đã lưu đội hình 2-1-2-1 lên Firebase.' }
  } catch (err) {
    statusMessage.value = {
      type: 'error',
      text: extractErrorMessage(err, 'Không lưu được đội hình.'),
    }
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
      statusMessage.value = { type: 'success', text: `Đã cập nhật hồ sơ ${payload.name}.` }
    } else {
      await addPlayer(payload)
      statusMessage.value = { type: 'success', text: `Đã thêm cầu thủ ${payload.name} vào đội.` }
    }
    formModalOpen.value = false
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

async function handleUnlockAdmin(): Promise<void> {
  if (!adminInput.value.trim()) return
  adminBusy.value = true
  statusMessage.value = null
  try {
    await unlockAdmin(adminInput.value)
    adminInput.value = ''
    statusMessage.value = { type: 'success', text: 'Đã mở khóa chế độ Quản trị (Sửa/Xóa cầu thủ).' }
  } catch (err) {
    statusMessage.value = {
      type: 'error',
      text: extractErrorMessage(err, 'Mã quản trị không đúng.'),
    }
  } finally {
    adminBusy.value = false
  }
}

async function confirmDeletePlayer(): Promise<void> {
  if (!deleteTarget.value) return
  deletingPlayer.value = true
  statusMessage.value = null
  try {
    const targetName = deleteTarget.value.name
    await deletePlayer(deleteTarget.value.id)
    deleteTarget.value = null
    statusMessage.value = { type: 'success', text: `Đã xóa cầu thủ ${targetName}.` }
  } catch (err) {
    statusMessage.value = {
      type: 'error',
      text: extractErrorMessage(err, 'Không xóa được cầu thủ.'),
    }
  } finally {
    deletingPlayer.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-7">
    <!-- Top Bar -->
    <section class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs">
      <div>
        <h1 class="font-display text-2xl font-bold tracking-wide text-ink sm:text-3xl">
          CẤU HÌNH CẦU THỦ &amp; ĐỘI HÌNH
        </h1>
        <p class="mt-0.5 text-sm text-ink-muted">
          Tất cả thành viên đều có thể thêm cầu thủ mới và đăng ký vào đội hình 7 người.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <NuxtLink
          to="/"
          class="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
        >
          ← Xem sân chính
        </NuxtLink>
        <button
          type="button"
          class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-team-crimson px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-team-crimson-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-team-crimson"
          @click="openCreateModal"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Thêm cầu thủ</span>
        </button>
      </div>
    </section>

    <div
      v-if="statusMessage"
      role="status"
      aria-live="polite"
      class="rounded-2xl border px-4 py-3 text-sm font-medium"
      :class="
        statusMessage.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-turf-dark'
          : 'border-rose-200 bg-rose-50 text-rose-900'
      "
    >
      {{ statusMessage.text }}
    </div>

    <!-- Admin Unlock Strip -->
    <section class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-surface px-4 py-3 shadow-xs">
      <div class="flex items-center gap-2 text-sm">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-ink-muted" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span class="font-medium text-ink">
          {{ adminUnlocked ? 'Chế độ Quản trị đang mở (có thể sửa & xóa cầu thủ).' : 'Cần sửa hoặc xóa cầu thủ cũ? Mở khóa Quản trị.' }}
        </span>
      </div>

      <div v-if="adminUnlocked">
        <button
          type="button"
          class="min-h-10 cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          @click="lockAdmin"
        >
          Khóa chế độ Admin
        </button>
      </div>

      <form v-else class="flex w-full items-center gap-2 sm:w-auto" @submit.prevent="handleUnlockAdmin">
        <label for="admin-secret-input" class="sr-only">Mã quản trị</label>
        <input
          id="admin-secret-input"
          v-model="adminInput"
          type="password"
          placeholder="Nhập mã Admin..."
          class="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark sm:w-48"
        >
        <button
          type="submit"
          :disabled="adminBusy || !adminInput.trim()"
          class="min-h-10 cursor-pointer rounded-xl bg-ink px-3.5 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          {{ adminBusy ? 'Đang kiểm tra...' : 'Mở khóa' }}
        </button>
      </form>
    </section>

    <!-- Mobile Tab Switcher -->
    <div class="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-surface p-1.5 lg:hidden">
      <button
        type="button"
        class="min-h-11 cursor-pointer rounded-xl text-sm font-semibold transition-colors"
        :class="activeMobileTab === 'lineup' ? 'bg-turf-dark text-white' : 'text-ink-muted hover:bg-slate-100'"
        @click="activeMobileTab = 'lineup'"
      >
        Xếp đội hình
      </button>
      <button
        type="button"
        class="min-h-11 cursor-pointer rounded-xl text-sm font-semibold transition-colors"
        :class="activeMobileTab === 'roster' ? 'bg-turf-dark text-white' : 'text-ink-muted hover:bg-slate-100'"
        @click="activeMobileTab = 'roster'"
      >
        Danh sách ({{ squad.players.length }})
      </button>
    </div>

    <!-- Main 2-Column Workspace -->
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div
        class="space-y-5 lg:col-span-7"
        :class="activeMobileTab === 'lineup' ? 'block' : 'hidden lg:block'"
      >
        <LineupConfigurator
          :lineup="squad.lineup"
          :players="squad.players"
          :saving="savingLineup"
          :highlighted-slot="highlightedSlot"
          @save="handleSaveLineup"
        />

        <div class="rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs">
          <p class="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink-muted">
            Xem nhanh sân đấu hiện tại
          </p>
          <TacticalPitch
            :lineup="squad.lineup"
            :players="squad.players"
            :interactive-empty="false"
            @select-player="(p) => (detailPlayer = p)"
          />
        </div>
      </div>

      <div
        class="lg:col-span-5"
        :class="activeMobileTab === 'roster' ? 'block' : 'hidden lg:block'"
      >
        <SquadRosterList
          :players="squad.players"
          :lineup="squad.lineup"
          :admin-unlocked="adminUnlocked"
          @view="(p) => (detailPlayer = p)"
          @edit="openEditModal"
          @delete="(p) => (deleteTarget = p)"
        />
      </div>
    </div>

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

    <PlayerDetailModal
      :open="detailPlayer !== null"
      :player="detailPlayer"
      :assigned-slot="detailPlayer ? findAssignedSlot(squad.lineup, detailPlayer.id) : null"
      @close="detailPlayer = null"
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
