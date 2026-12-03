<script setup lang="ts">
import { useState } from '#imports'

const drawerOpen = useState<boolean>('playbook-drawer-open', () => false)
const addPlayerSignal = useState<number>('playbook-add-player-signal', () => 0)
const { squad } = useSquadStore()

function openAddPlayer(): void {
  addPlayerSignal.value++
}
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-slate-200 bg-surface/95 backdrop-blur">
    <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
      <NuxtLink
        to="/"
        class="flex min-h-11 items-center gap-2.5 rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
      >
        <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-turf-dark text-white shadow-sm">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <line x1="12" y1="4" x2="12" y2="20" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </span>
        <div class="min-w-0">
          <p class="font-display text-lg font-bold tracking-wide text-ink leading-none">
            PLAYBOOK 7V7
          </p>
          <p class="mt-0.5 truncate text-xs text-ink-muted">
            Sơ đồ 2-1-2-1 bóng đá nữ
          </p>
        </div>
      </NuxtLink>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-ink transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark sm:text-sm"
          @click="drawerOpen = true"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>Đội hình ({{ squad.players.length }})</span>
        </button>

        <button
          type="button"
          class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-team-crimson px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-team-crimson-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-team-crimson sm:text-sm"
          @click="openAddPlayer"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span class="hidden sm:inline">Thêm cầu thủ</span>
          <span class="sm:hidden">Thêm</span>
        </button>
      </div>
    </div>
  </header>
</template>
