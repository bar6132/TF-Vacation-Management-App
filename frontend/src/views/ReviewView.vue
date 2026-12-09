<script setup>
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import StatusBadge from '@/components/StatusBadge.vue';
import VacationDetailDialog from '@/components/VacationDetailDialog.vue';
import { errorMessage } from '@/api/http.js';
import { formatRange } from '@/lib/dates.js';
import { STATUS_OPTIONS, STATUS_STYLES } from '@/lib/status.js';
import { useReviewStore } from '@/stores/review.js';

const store = useReviewStore();
const selected = ref(null);
const busy = ref(false);

const pageCount = computed(() => Math.max(1, Math.ceil(store.total / store.filters.pageSize)));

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
  <Card>
    <CardHeader class="gap-4">
      <CardTitle>All vacation requests</CardTitle>
      <div class="flex flex-wrap items-end gap-4">
        <div class="space-y-1">
          <Label>Status</Label>
          <Select :model-value="store.filters.status" @update:model-value="(v) => safely(() => store.setFilter('status', v))">
            <SelectTrigger class="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem v-for="s in STATUS_OPTIONS" :key="s" :value="s">{{ STATUS_STYLES[s].label }}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="space-y-1">
          <Label>Employee</Label>
          <Select :model-value="store.filters.userId" @update:model-value="(v) => safely(() => store.setFilter('userId', v))">
            <SelectTrigger class="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Everyone</SelectItem>
              <SelectItem v-for="u in store.users" :key="u.id" :value="String(u.id)">{{ u.name }}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </CardHeader>

    <CardContent>
      <p v-if="store.loading && !store.items.length" class="py-8 text-center text-sm text-muted-foreground">Loading…</p>
      <p v-else-if="!store.items.length" class="py-8 text-center text-sm text-muted-foreground">No requests match these filters.</p>
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Dates</TableHead>
            <TableHead>Days</TableHead>
            <TableHead>Status</TableHead>
            <TableHead class="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="v in store.items" :key="v.id">
            <TableCell class="font-medium">{{ v.userName }}</TableCell>
            <TableCell>
              {{ formatRange(v.startDate, v.endDate) }}
              <div v-if="v.reason" class="text-xs text-muted-foreground">{{ v.reason }}</div>
            </TableCell>
            <TableCell>{{ v.workingDays }}</TableCell>
            <TableCell><StatusBadge :status="v.status" /></TableCell>
            <TableCell class="text-right">
              <Button size="sm" :variant="v.status === 'PENDING' ? 'default' : 'outline'" @click="selected = v">
                {{ v.status === 'PENDING' ? 'Review' : 'Details' }}
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <div class="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>{{ store.total }} request{{ store.total === 1 ? '' : 's' }}</span>
        <div class="flex items-center gap-2">
          <Button variant="outline" size="icon-sm" aria-label="Previous page" :disabled="store.filters.page <= 1" @click="safely(() => store.setPage(store.filters.page - 1))">
            <ChevronLeft />
          </Button>
          <span>Page {{ store.filters.page }} of {{ pageCount }}</span>
          <Button variant="outline" size="icon-sm" aria-label="Next page" :disabled="store.filters.page >= pageCount" @click="safely(() => store.setPage(store.filters.page + 1))">
            <ChevronRight />
          </Button>
        </div>
      </div>
    </CardContent>
  </Card>

  <VacationDetailDialog :vacation="selected" can-review :busy="busy" @close="selected = null" @decide="decide" />
</template>
