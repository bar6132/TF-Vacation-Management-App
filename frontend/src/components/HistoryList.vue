<script setup>
import { ref, watch } from 'vue';
import { vacationApi } from '@/api/endpoints.js';
import { formatDateTime } from '@/lib/dates.js';

const props = defineProps({ vacationId: { type: Number, required: true } });

const entries = ref([]);
const loading = ref(true);

const LABELS = { CREATED: 'Requested', UPDATED: 'Edited', CANCELLED: 'Cancelled', APPROVED: 'Approved', REJECTED: 'Rejected' };

watch(
  () => props.vacationId,
  async (id) => {
    loading.value = true;
    try {
      entries.value = await vacationApi.history(id);
    } catch {
      entries.value = [];
    } finally {
      loading.value = false;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div>
    <h3 class="mb-2 text-sm font-semibold">History</h3>
    <p v-if="loading" class="text-sm text-muted-foreground" role="status">Loading…</p>
    <ol v-else class="space-y-2 border-l pl-4">
      <li v-for="e in entries" :key="e.id" class="relative text-sm">
        <span class="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
        <span class="font-medium">{{ LABELS[e.action] ?? e.action }}</span>
        by {{ e.actorName }}
        <span class="text-xs text-muted-foreground">· {{ formatDateTime(e.createdAt) }}</span>
        <p v-if="e.comment" class="text-muted-foreground">“{{ e.comment }}”</p>
      </li>
    </ol>
  </div>
</template>
