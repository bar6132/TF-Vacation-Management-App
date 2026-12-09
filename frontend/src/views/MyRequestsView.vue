<script setup>
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { CalendarPlus, History, Pencil, Trash2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import EmptyState from '@/components/EmptyState.vue';
import HistoryList from '@/components/HistoryList.vue';
import PageHeader from '@/components/PageHeader.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import TableSkeleton from '@/components/TableSkeleton.vue';
import VacationForm from '@/components/VacationForm.vue';
import { errorMessage } from '@/api/http.js';
import { formatRange } from '@/lib/dates.js';
import { useVacationStore } from '@/stores/vacations.js';

const store = useVacationStore();

const filter = ref('ALL');
const editing = ref(null);
const formError = ref('');
const busy = ref(false);
const historyFor = ref(null);
const toCancel = ref(null);
const form = ref(null);

const visible = computed(() => (filter.value === 'ALL' ? store.mine : store.mine.filter((v) => v.status === filter.value)));
// The request being edited is already counted in `remaining`, but the server ignores it when
// re-checking the allowance, so give its days back before warning "over budget".
const remainingForForm = computed(() =>
  store.balance ? store.balance.remaining + (editing.value?.workingDays ?? 0) : null,
);
const used = computed(() => (store.balance ? store.balance.approved + store.balance.pending : 0));
const usedPercent = computed(() => (store.balance ? Math.min(100, (used.value / store.balance.allowance) * 100) : 0));
const counts = computed(() => ({
  ALL: store.mine.length,
  ...Object.fromEntries(['PENDING', 'APPROVED', 'REJECTED'].map((s) => [s, store.mine.filter((v) => v.status === s).length])),
}));

onMounted(() => store.load().catch((e) => toast.error(errorMessage(e))));

async function submit(payload) {
  formError.value = '';
  busy.value = true;
  try {
    if (editing.value) {
      await store.update(editing.value.id, payload);
      toast.success('Request updated');
      editing.value = null;
    } else {
      await store.create(payload);
      toast.success('Request submitted for approval');
      form.value?.reset();
    }
  } catch (e) {
    formError.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}

async function confirmCancel() {
  const vacation = toCancel.value;
  busy.value = true;
  try {
    await store.cancel(vacation.id);
    if (editing.value?.id === vacation.id) editing.value = null;
    toast.success('Request cancelled');
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    busy.value = false;
    toCancel.value = null;
  }
}
</script>

<template>
  <PageHeader title="My vacation requests" subtitle="Request time off and follow its status." />

  <div class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
    <div class="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle class="text-lg">{{ editing ? 'Edit request' : 'New request' }}</CardTitle>
          <CardDescription>{{ editing ? 'Only pending requests can be edited.' : 'Pick your dates and send it for approval.' }}</CardDescription>
        </CardHeader>
        <CardContent>
          <VacationForm
            ref="form"
            :vacation="editing"
            :busy="busy"
            :error="formError"
            :remaining="remainingForForm"
            @submit="submit"
            @cancel="editing = null"
          />
        </CardContent>
      </Card>

      <Card v-if="store.balance" data-testid="balance">
        <CardHeader>
          <CardTitle class="text-lg">{{ store.balance.year }} balance</CardTitle>
          <CardDescription>Working days (Mon–Fri) out of {{ store.balance.allowance }}.</CardDescription>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="flex items-baseline gap-2">
            <span class="text-4xl font-semibold tabular">{{ store.balance.remaining }}</span>
            <span class="text-sm text-muted-foreground">days left</span>
          </div>
          <div
            class="h-2.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            :aria-valuenow="used"
            aria-valuemin="0"
            :aria-valuemax="store.balance.allowance"
            :aria-label="`${used} of ${store.balance.allowance} vacation days used`"
          >
            <div class="flex h-full">
              <div class="h-full bg-emerald-700 transition-[width] duration-300" :style="{ width: `${(store.balance.approved / store.balance.allowance) * 100}%` }" />
              <div class="h-full bg-amber-400 transition-[width] duration-300" :style="{ width: `${(store.balance.pending / store.balance.allowance) * 100}%` }" />
            </div>
          </div>
          <p class="flex gap-4 text-xs text-muted-foreground">
            <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-emerald-700" aria-hidden="true" /> {{ store.balance.approved }} approved</span>
            <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-amber-400" aria-hidden="true" /> {{ store.balance.pending }} pending</span>
          </p>
        </CardContent>
      </Card>
    </div>

    <Card class="self-start">
      <CardHeader class="gap-3">
        <CardTitle class="text-lg">History</CardTitle>
        <Tabs v-model="filter">
          <TabsList class="h-auto flex-wrap">
            <TabsTrigger v-for="t in [['ALL', 'All'], ['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected']]" :key="t[0]" :value="t[0]" class="min-h-9 gap-1.5">
              {{ t[1] }}
              <span class="rounded-full bg-muted px-1.5 text-xs tabular text-muted-foreground">{{ counts[t[0]] }}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent>
        <TableSkeleton v-if="store.loading && !store.mine.length" />
        <EmptyState
          v-else-if="!visible.length"
          :icon="CalendarPlus"
          :title="filter === 'ALL' ? 'No vacation requests yet' : 'Nothing in this view'"
          :hint="filter === 'ALL' ? 'Use the form to request your first vacation.' : 'Try another status tab.'"
        />
        <div v-else class="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dates</TableHead>
                <TableHead class="hidden sm:table-cell">Days</TableHead>
                <TableHead>Status</TableHead>
                <TableHead class="text-right"><span class="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="v in visible" :key="v.id">
                <TableCell class="whitespace-normal">
                  <div class="font-medium tabular">{{ formatRange(v.startDate, v.endDate) }}</div>
                  <div class="text-xs text-muted-foreground sm:hidden">{{ v.workingDays }} working days</div>
                  <div v-if="v.reason" class="text-xs text-muted-foreground">{{ v.reason }}</div>
                  <div v-if="v.reviewComment" class="mt-1 text-xs italic text-muted-foreground">Validator: “{{ v.reviewComment }}”</div>
                </TableCell>
                <TableCell class="hidden tabular sm:table-cell">{{ v.workingDays }} <span class="text-xs text-muted-foreground">working</span></TableCell>
                <TableCell><StatusBadge :status="v.status" /></TableCell>
                <TableCell class="text-right">
                  <div class="flex justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" class="pointer-coarse:size-11" aria-label="View history" title="History" @click="historyFor = v"><History /></Button>
                    <template v-if="v.status === 'PENDING'">
                      <Button variant="ghost" size="icon-sm" class="pointer-coarse:size-11" aria-label="Edit request" title="Edit" @click="editing = v"><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" class="pointer-coarse:size-11" aria-label="Cancel request" title="Cancel request" @click="toCancel = v">
                        <Trash2 class="text-destructive" />
                      </Button>
                    </template>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <Dialog :open="Boolean(historyFor)" @update:open="(o) => !o && (historyFor = null)">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ historyFor && formatRange(historyFor.startDate, historyFor.endDate) }}</DialogTitle>
          <DialogDescription>Everything that happened to this request.</DialogDescription>
        </DialogHeader>
        <HistoryList v-if="historyFor" :vacation-id="historyFor.id" />
      </DialogContent>
    </Dialog>

    <ConfirmDialog
      :open="Boolean(toCancel)"
      title="Cancel this request?"
      :description="toCancel ? `${formatRange(toCancel.startDate, toCancel.endDate)} will be withdrawn. You can submit a new request any time.` : ''"
      confirm-label="Cancel request"
      :busy="busy"
      @confirm="confirmCancel"
      @cancel="toCancel = null"
    />
  </div>
</template>
