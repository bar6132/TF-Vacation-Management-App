<script setup>
defineProps({ rows: { type: Number, default: 4 } });
</script>

<template>
  <div class="space-y-3 py-2" role="status" aria-label="Loading">
    <div v-for="i in rows" :key="i" class="flex items-center gap-4">
      <div class="h-4 w-1/3 animate-pulse rounded bg-muted" />
      <div class="h-4 w-1/6 animate-pulse rounded bg-muted" />
      <div class="ml-auto h-6 w-20 animate-pulse rounded-full bg-muted" />
    </div>
  </div>
</template>
