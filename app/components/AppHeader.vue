<script setup lang="ts">
const route = useRoute()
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
          <p class="mt-0.5 text-xs text-ink-muted truncate">
            Sơ đồ 2-1-2-1 bóng đá nữ
          </p>
        </div>
      </NuxtLink>

      <nav aria-label="Điều hướng chính" class="flex items-center gap-1.5 sm:gap-2">
        <NuxtLink
          to="/"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
          :class="route.path === '/' ? 'bg-turf-dark text-white shadow-xs' : 'text-ink-muted hover:bg-slate-100 hover:text-ink'"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
          <span>Sân đấu</span>
        </NuxtLink>

        <NuxtLink
          to="/setup"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
          :class="route.path.startsWith('/setup') ? 'bg-team-crimson text-white shadow-xs' : 'text-ink-muted hover:bg-slate-100 hover:text-ink'"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 11h-6m3-3v6" />
          </svg>
          <span>Cấu hình</span>
        </NuxtLink>
      </nav>
    </div>
  </header>
</template>
