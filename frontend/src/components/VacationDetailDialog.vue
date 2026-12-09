<script setup>
import { computed, ref, watch } from 'vue';
import { Check, LoaderCircle, TriangleAlert, X } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import HistoryList from '@/components/HistoryList.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import { vacationApi } from '@/api/endpoints.js';
import { formatRange, initials } from '@/lib/dates.js';
import { useAuthStore } from '@/stores/auth.js';

const props = defineProps({
  /** A calendar entry or a request row. `null` keeps the dialog closed. */
  vacation: { type: Object, default: null },
  /** Validators can decide here; requesters only look. */
  canReview: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['close', 'decide']);

const auth = useAuthStore();
const comment = ref('');
const showError = ref(false);
const conflicts = ref([]);

const isPending = computed(() => props.vacation?.status === 'PENDING');
const reviewing = computed(() => props.canReview && isPending.value);
// History is only exposed by the API to the owner and to validators.
const showHistory = computed(() => auth.isValidator || props.vacation?.userId === auth.user?.id);

watch(
  () => props.vacation?.id,
  async () => {
    comment.value = '';
    showError.value = false;
    conflicts.value = [];
    if (reviewing.value) {
      try {
        conflicts.value = await vacationApi.conflicts(props.vacation.id);
      } catch {
        conflicts.value = [];
      }
    }
  },
);

function decide(decision) {
  if (decision === 'reject' && !comment.value.trim()) {
    showError.value = true; // rule 5, mirrored for instant feedback
    return;
  }
  emit('decide', { id: props.vacation.id, decision, comment: comment.value.trim() || null });
}
</script>

<template>
  <Dialog :open="Boolean(vacation)" @update:open="(open) => !open && emit('close')">
    <DialogContent v-if="vacation" class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle class="flex items-center gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground" aria-hidden="true">{{ initials(vacation.userName) }}</span>
          <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
            {{ vacation.userName }}
            <StatusBadge :status="vacation.status" />
          </span>
        </DialogTitle>
        <DialogDescription>Vacation request details</DialogDescription>
      </DialogHeader>

      <dl class="grid grid-cols-[120px_1fr] gap-y-2.5 rounded-lg bg-muted/50 p-3 text-sm tabular">
        <dt class="text-muted-foreground">Dates</dt>
        <dd class="font-medium">{{ formatRange(vacation.startDate, vacation.endDate) }}</dd>
        <dt class="text-muted-foreground">Number of days</dt>
        <dd>{{ vacation.days }} calendar · {{ vacation.workingDays }} working</dd>
        <template v-if="vacation.reason">
          <dt class="text-muted-foreground">Reason</dt>
          <dd>{{ vacation.reason }}</dd>
        </template>
        <template v-if="vacation.reviewComment">
          <dt class="text-muted-foreground">Validator</dt>
          <dd class="italic">“{{ vacation.reviewComment }}”</dd>
        </template>
      </dl>

      <div v-if="conflicts.length" class="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" data-testid="conflicts">
        <p class="mb-1 flex items-center gap-2 font-medium"><TriangleAlert class="size-4" /> Team overlap ({{ conflicts.length }})</p>
        <ul class="list-inside list-disc">
          <li v-for="c in conflicts" :key="c.id">
            {{ c.userName }} · {{ formatRange(c.startDate, c.endDate) }}
            <span class="text-xs">({{ c.status.toLowerCase() }})</span>
          </li>
        </ul>
      </div>

      <HistoryList v-if="showHistory" :vacation-id="vacation.id" />

      <div v-if="reviewing" class="space-y-3 border-t pt-4">
        <div class="space-y-2">
          <Label for="review-comment">Comment <span class="font-normal text-muted-foreground">(required to reject)</span></Label>
          <Textarea id="review-comment" v-model="comment" rows="2" maxlength="1000" @input="showError = false" />
          <p v-if="showError" role="alert" class="text-sm text-destructive">A comment is required to reject a request.</p>
        </div>
        <div class="flex gap-2">
          <Button class="min-h-10" :disabled="busy" @click="decide('approve')">
            <LoaderCircle v-if="busy" class="animate-spin" /><Check v-else /> Approve
          </Button>
          <Button variant="destructive" class="min-h-10" :disabled="busy" @click="decide('reject')"><X /> Reject</Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
