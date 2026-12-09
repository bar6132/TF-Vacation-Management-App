<script setup>
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { ChevronLeft, ChevronRight, Inbox } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import EmptyState from '@/components/EmptyState.vue';
import PageHeader from '@/components/PageHeader.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import TableSkeleton from '@/components/TableSkeleton.vue';
import VacationDetailDialog from '@/components/VacationDetailDialog.vue';
import { errorMessage } from '@/api/http.js';
import { formatRange, initials } from '@/lib/dates.js';
import { useReviewStore } from '@/stores/review.js';

const store = useReviewStore();
const selected = ref(null);
const busy = ref(false);

const pageCount = computed(() => Math.max(1, Math.ceil(store.total / store.filters.pageSize)));
const rangeLabel = computed(() => {
  if (!store.total) return '0 requests';
  const from = (store.filters.page - 1) * store.filters.pageSize + 1;
  return `${from}–${from + store.items.length - 1} of ${store.total}`;
});

const STATUS_TABS = [
  ['ALL', 'All'],
  ['PENDING', 'Pending'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
];

onMounted(() => {
  store.loadUsers().catch((e) => toast.error(errorMessage(e)));
  store.load().catch((e) => toast.error(errorMessage(e)));
});

const safely = (action) => action().catch((e) => toast.error(errorMessage(e)));

async function decide({ id, decision, comment }) {
  busy.value = true;
  try {
    await (decision === 'approve' ? store.approve(id, comment) : store.reject(id, comment));
    toast.success(decision === 'approve' ? 'Request approved' : 'Request rejected');
    selected.value = null;
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <PageHeader title="Vacation requests" subtitle="Review, approve or reject your team's requests." />

  <Card>
    <CardHeader class="gap-4">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <Tabs :model-value="store.filters.status" @update:model-value="(v) => safely(() => store.setFilter('status', v))">
          <TabsList class="h-auto flex-wrap" aria-label="Filter by status">
            <TabsTrigger v-for="t in STATUS_TABS" :key="t[0]" :value="t[0]" class="min-h-9">{{ t[1] }}</TabsTrigger>
          </TabsList>
        </Tabs>

        <div class="space-y-1">
          <Label for="employee-filter">Employee</Label>
          <Select :model-value="store.filters.userId" @update:model-value="(v) => safely(() => store.setFilter('userId', v))">
            <SelectTrigger id="employee-filter" class="w-52 min-h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Everyone</SelectItem>
              <SelectItem v-for="u in store.users" :key="u.id" :value="String(u.id)">{{ u.name }}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </CardHeader>

    <CardContent>
      <TableSkeleton v-if="store.loading && !store.items.length" :rows="5" />
      <EmptyState v-else-if="!store.items.length" :icon="Inbox" title="No requests match these filters" hint="Try a different status or employee." />
      <div v-else class="overflow-x-auto" :class="{ 'opacity-60 transition-opacity': store.loading }">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead class="hidden sm:table-cell">Days</TableHead>
              <TableHead class="hidden sm:table-cell">Status</TableHead>
              <TableHead class="text-right"><span class="sr-only">Action</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="v in store.items" :key="v.id">
              <TableCell>
                <div class="flex items-center gap-2.5">
                  <span class="hidden size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground sm:flex" aria-hidden="true">{{ initials(v.userName) }}</span>
                  <span class="font-medium leading-tight">{{ v.userName }}</span>
                </div>
              </TableCell>
              <TableCell class="whitespace-normal">
                <div class="tabular">{{ formatRange(v.startDate, v.endDate) }}</div>
                <div class="mt-1 sm:hidden"><StatusBadge :status="v.status" /></div>
                <div v-if="v.reason" class="max-w-56 truncate text-xs text-muted-foreground" :title="v.reason">{{ v.reason }}</div>
              </TableCell>
              <TableCell class="hidden tabular sm:table-cell">{{ v.workingDays }}</TableCell>
              <TableCell class="hidden sm:table-cell"><StatusBadge :status="v.status" /></TableCell>
              <TableCell class="text-right">
                <Button size="sm" class="min-h-9 pointer-coarse:min-h-11" :variant="v.status === 'PENDING' ? 'default' : 'outline'" @click="selected = v">
                  {{ v.status === 'PENDING' ? 'Review' : 'Details' }}
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div class="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span class="tabular" aria-live="polite">{{ rangeLabel }}</span>
        <div class="flex items-center gap-2">
          <Button variant="outline" size="icon-sm" class="pointer-coarse:size-11" aria-label="Previous page" :disabled="store.filters.page <= 1" @click="safely(() => store.setPage(store.filters.page - 1))">
            <ChevronLeft />
          </Button>
          <span class="tabular">Page {{ store.filters.page }} of {{ pageCount }}</span>
          <Button variant="outline" size="icon-sm" class="pointer-coarse:size-11" aria-label="Next page" :disabled="store.filters.page >= pageCount" @click="safely(() => store.setPage(store.filters.page + 1))">
            <ChevronRight />
          </Button>
        </div>
      </div>
    </CardContent>
  </Card>

  <VacationDetailDialog :vacation="selected" can-review :busy="busy" @close="selected = null" @decide="decide" />
</template>
