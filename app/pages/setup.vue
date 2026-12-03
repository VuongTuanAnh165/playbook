<script setup lang="ts">
const route = useRoute()

await navigateTo(
  {
    path: '/',
    query: {
      drawer: '1',
      ...(typeof route.query.slot === 'string' ? { slot: route.query.slot } : {}),
    },
  },
  { replace: true },
)
</script>

<template>
  <div class="p-8 text-center text-sm text-ink-muted">
    Đang chuyển về màn hình chính...
  </div>
</template>
