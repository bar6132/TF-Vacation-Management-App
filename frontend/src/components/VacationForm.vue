<script setup>
import { computed, ref, watch } from 'vue';
import { LoaderCircle } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { countWorkingDays, daysInclusive, todayIso } from '@/lib/dates.js';

const props = defineProps({
  /** When set, the form edits this request instead of creating a new one. */
  vacation: { type: Object, default: null },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
  /** Working days left this year; used for an early, non-blocking warning. */
  remaining: { type: Number, default: null },
});
const emit = defineEmits(['submit', 'cancel']);

const startDate = ref('');
const endDate = ref('');
const reason = ref('');
const touched = ref(false); // errors appear after the first blur or submit, not while typing
const today = todayIso();

watch(
  () => props.vacation,
  (v) => {
    startDate.value = v?.startDate ?? '';
    endDate.value = v?.endDate ?? '';
    reason.value = v?.reason ?? '';
    touched.value = false;
  },
  { immediate: true },
);

// Mirrors the backend rules for instant feedback; the server stays the authority.
const localError = computed(() => {
  if (startDate.value && startDate.value < today) return 'The start date cannot be in the past.';
  if (startDate.value && endDate.value && endDate.value < startDate.value) return 'The end date must be on or after the start date.';
  return '';
});

const summary = computed(() => {
  if (!startDate.value || !endDate.value || localError.value) return null;
  return { days: daysInclusive(startDate.value, endDate.value), working: countWorkingDays(startDate.value, endDate.value) };
});

const overBudget = computed(() => summary.value && props.remaining !== null && summary.value.working > props.remaining);
const shownError = computed(() => (touched.value && localError.value) || props.error);

function submit() {
  touched.value = true;
  if (localError.value) return;
  emit('submit', { startDate: startDate.value, endDate: endDate.value, reason: reason.value.trim() || null });
}

function reset() {
  startDate.value = endDate.value = reason.value = '';
  touched.value = false;
}
defineExpose({ reset });
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="submit">
    <div class="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
      <div class="space-y-2">
        <Label for="startDate">Start date</Label>
        <Input id="startDate" v-model="startDate" type="date" :min="today" required class="h-11 sm:h-9" @blur="touched = true" />
      </div>
      <div class="space-y-2">
        <Label for="endDate">End date</Label>
        <Input id="endDate" v-model="endDate" type="date" :min="startDate || today" required class="h-11 sm:h-9" @blur="touched = true" />
      </div>
    </div>

    <p v-if="summary" class="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground tabular" data-testid="summary">
      <strong>{{ summary.working }}</strong> working day{{ summary.working === 1 ? '' : 's' }}
      <span class="text-accent-foreground/70">· {{ summary.days }} calendar</span>
    </p>
    <p v-if="overBudget" role="status" class="text-sm text-amber-800">
      That is more than your {{ remaining }} remaining day{{ remaining === 1 ? '' : 's' }} — the request will be refused.
    </p>

    <div class="space-y-2">
      <Label for="reason">Reason <span class="font-normal text-muted-foreground">(optional)</span></Label>
      <Textarea id="reason" v-model="reason" rows="3" maxlength="500" placeholder="Family trip, rest, …" />
    </div>

    <p v-if="shownError" role="alert" class="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{{ shownError }}</p>

    <div class="flex flex-wrap gap-2">
      <Button type="submit" class="min-h-11 sm:min-h-9" :disabled="busy">
        <LoaderCircle v-if="busy" class="animate-spin" />
        {{ vacation ? 'Save changes' : 'Submit request' }}
      </Button>
      <Button v-if="vacation" type="button" variant="outline" class="min-h-11 sm:min-h-9" @click="emit('cancel')">Cancel edit</Button>
    </div>
  </form>
</template>
