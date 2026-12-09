<script setup>
import { Check, Clock, X } from '@lucide/vue';
import { STATUS_ICONS } from '@/lib/status.js';

defineProps({ status: { type: String, required: true } });
const icons = { clock: Clock, check: Check, x: X };
</script>

<template>
  <!-- Status must not rely on color alone: every state also has its own glyph. -->
  <component :is="icons[STATUS_ICONS[status]]" class="size-3 shrink-0" aria-hidden="true" />
</template>
