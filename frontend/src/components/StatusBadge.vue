<script setup>
import { Badge } from '@/components/ui/badge';
import StatusIcon from '@/components/StatusIcon.vue';
import { STATUS_STYLES } from '@/lib/status.js';

defineProps({ status: { type: String, required: true } });
</script>

<template>
  <Badge variant="outline" :class="['gap-1', STATUS_STYLES[status]?.badge]">
    <StatusIcon :status="status" />
    {{ STATUS_STYLES[status]?.label ?? status }}
  </Badge>
</template>
