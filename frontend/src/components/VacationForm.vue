<script setup>
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { todayIso } from '@/lib/dates.js';

const props = defineProps({
  /** When set, the form edits this request instead of creating a new one. */
  vacation: { type: Object, default: null },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['submit', 'cancel']);

const startDate = ref('');
const endDate = ref('');
const reason = ref('');
const today = todayIso();

watch(
  () => props.vacation,
  (v) => {
    startDate.value = v?.startDate ?? '';
    endDate.value = v?.endDate ?? '';
    reason.value = v?.reason ?? '';
  },
  { immediate: true },
);

// Mirrors the backend rules for instant feedback; the server stays the authority.
const localError = computed(() => {
  if (startDate.value && startDate.value < today) return 'The start date cannot be in the past.';
  if (startDate.value && endDate.value && endDate.value < startDate.value) return 'The end date must be on or after the start date.';
  return '';
});

function submit() {
  if (localError.value) return;
  emit('submit', { startDate: startDate.value, endDate: endDate.value, reason: reason.value.trim() || null });
}

function reset() {
  startDate.value = endDate.value = reason.value = '';
}
defineExpose({ reset });
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <div class="grid grid-cols-2 gap-3">
      <div class="space-y-2">
        <Label for="startDate">Start date</Label>
        <Input id="startDate" v-model="startDate" type="date" :min="today" required />
      </div>
      <div class="space-y-2">
        <Label for="endDate">End date</Label>
        <Input id="endDate" v-model="endDate" type="date" :min="startDate || today" required />
      </div>
    </div>
    <div class="space-y-2">
      <Label for="reason">Reason <span class="font-normal text-muted-foreground">(optional)</span></Label>
      <Textarea id="reason" v-model="reason" rows="3" maxlength="500" placeholder="Family trip, rest, …" />
    </div>

    <p v-if="localError || error" role="alert" class="text-sm text-destructive">{{ localError || error }}</p>

    <div class="flex gap-2">
      <Button type="submit" :disabled="busy || Boolean(localError)">
        {{ vacation ? 'Save changes' : 'Submit request' }}
      </Button>
      <Button v-if="vacation" type="button" variant="outline" @click="emit('cancel')">Cancel edit</Button>
    </div>
  </form>
</template>
