<script setup lang="ts">
import { ref } from 'vue'
import type { FormationSlot } from '#shared/constants/formation'
import {
  createEmptyReserves,
  type LineupReserves,
  type LineupSlots,
  type Player,
} from '#shared/types/playbook'

withDefaults(
  defineProps<{
    open: boolean
    lineup: LineupSlots
    reserves?: LineupReserves
    players: Player[]
    savingLineup: boolean
    adminUnlocked: boolean
    highlightedSlot?: FormationSlot | null
    initialTab?: 'lineup' | 'roster'
  }>(),
  {
    reserves: () => createEmptyReserves(),
    highlightedSlot: null,
    initialTab: 'lineup',
  },
)

const emit = defineEmits<{
  close: []
  saveLineup: [slots: LineupSlots, reserves: LineupReserves]
  addPlayer: []
  viewPlayer: [player: Player]
  editPlayer: [player: Player]
  deletePlayer: [player: Player]
  unlockAdmin: [key: string]
  lockAdmin: []
}>()

const activeTab = ref<'lineup' | 'roster'>('lineup')
const adminInput = ref('')

function submitAdmin(): void {
  if (!adminInput.value.trim()) return
  emit('unlockAdmin', adminInput.value)
  adminInput.value = ''
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-45 flex justify-end bg-slate-950/55 backdrop-blur-xs"
      @click.self="emit('close')"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Quản lý đội hình và danh sách cầu thủ"
        class="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-canvas shadow-2xl"
        @keydown.escape="emit('close')"
      >
        <div class="flex items-center justify-between gap-3 border-b border-slate-200 bg-surface px-4 py-3 sm:px-5">
          <div>
            <h2 class="font-display text-xl font-bold tracking-wide text-ink">
              ĐỘI HÌNH &amp; CẦU THỦ
            </h2>
            <p class="text-xs text-ink-muted">
              Chỉnh sửa trực tiếp và xem cập nhật ngay trên sân
            </p>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-team-crimson px-3.5 text-xs font-semibold text-white hover:bg-team-crimson-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-team-crimson"
              @click="emit('addPlayer')"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Thêm cầu thủ</span>
            </button>

            <button
              type="button"
              aria-label="Đóng bảng cấu hình"
              class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
              @click="emit('close')"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Tabs -->
        <div class="grid grid-cols-2 gap-1.5 border-b border-slate-200 bg-surface px-4 py-2 sm:px-5">
          <button
            type="button"
            class="min-h-11 cursor-pointer rounded-xl text-sm font-semibold transition-colors"
            :class="activeTab === 'lineup' ? 'bg-turf-dark text-white' : 'text-ink-muted hover:bg-slate-100'"
            @click="activeTab = 'lineup'"
          >
            Xếp 7 vị trí
          </button>
          <button
            type="button"
            class="min-h-11 cursor-pointer rounded-xl text-sm font-semibold transition-colors"
            :class="activeTab === 'roster' ? 'bg-turf-dark text-white' : 'text-ink-muted hover:bg-slate-100'"
            @click="activeTab = 'roster'"
          >
            Danh sách ({{ players.length }})
          </button>
        </div>

        <!-- Scrollable Content -->
        <div class="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <LineupConfigurator
            v-if="activeTab === 'lineup'"
            :lineup="lineup"
            :reserves="reserves"
            :players="players"
            :saving="savingLineup"
            :highlighted-slot="highlightedSlot"
            @save="(s, r) => emit('saveLineup', s, r)"
          />

          <SquadRosterList
            v-else
            :players="players"
            :lineup="lineup"
            :admin-unlocked="adminUnlocked"
            @view="(p) => emit('viewPlayer', p)"
            @edit="(p) => emit('editPlayer', p)"
            @delete="(p) => emit('deletePlayer', p)"
          />

          <!-- Compact Admin Mode Footer -->
          <div class="rounded-2xl border border-slate-200 bg-surface p-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-medium text-ink-muted">
                {{
                  adminUnlocked
                    ? 'Chế độ Admin đang mở (thêm/sửa/xóa không giới hạn).'
                    : 'Giới hạn công khai: mỗi người tối đa 2 lần/2 giờ và mỗi cầu thủ sau khi sửa sẽ khóa 2 giờ. Nhập mã Admin để bỏ giới hạn & xóa:'
                }}
              </span>

              <button
                v-if="adminUnlocked"
                type="button"
                class="min-h-10 cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-ink hover:bg-slate-50"
                @click="emit('lockAdmin')"
              >
                Khóa Admin
              </button>

              <form v-else class="flex w-full items-center gap-2 sm:w-auto" @submit.prevent="submitAdmin">
                <label for="drawer-admin-key" class="sr-only">Mã quản trị</label>
                <input
                  id="drawer-admin-key"
                  v-model="adminInput"
                  type="password"
                  placeholder="Mã Admin..."
                  class="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark sm:w-40"
                >
                <button
                  type="submit"
                  :disabled="!adminInput.trim()"
                  class="min-h-10 cursor-pointer rounded-xl bg-ink px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  Mở khóa
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </Teleport>
</template>
