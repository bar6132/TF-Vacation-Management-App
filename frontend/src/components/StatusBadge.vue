<script setup>
import { Badge } from '@/components/ui/badge';
import { STATUS_STYLES } from '@/lib/status.js';

defineProps({ status: { type: String, required: true } });
</script>

<template>
  <Badge variant="outline" :class="STATUS_STYLES[status]?.badge">
    {{ STATUS_STYLES[status]?.label ?? status }}
  </Badge>
</template>
