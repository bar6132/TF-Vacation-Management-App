<script setup>
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { History, Pencil, Trash2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import HistoryList from '@/components/HistoryList.vue';
import StatusBadge from '@/components/StatusBadge.vue';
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
const form = ref(null);

const visible = computed(() => (filter.value === 'ALL' ? store.mine : store.mine.filter((v) => v.status === filter.value)));
const used = computed(() => (store.balance ? store.balance.approved + store.balance.pending : 0));
const usedPercent = computed(() => (store.balance ? Math.min(100, (used.value / store.balance.allowance) * 100) : 0));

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
      toast.success('Request submitted');
      form.value?.reset();
    }
  } catch (e) {
    formError.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}

async function cancel(vacation) {
  if (!confirm(`Cancel the request for ${formatRange(vacation.startDate, vacation.endDate)}?`)) return;
  try {
    await store.cancel(vacation.id);
    if (editing.value?.id === vacation.id) editing.value = null;
    toast.success('Request cancelled');
  } catch (e) {
    toast.error(errorMessage(e));
  }
}
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-[340px_1fr]">
    <div class="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{{ editing ? 'Edit request' : 'New vacation request' }}</CardTitle>
          <CardDescription>{{ editing ? 'Only pending requests can be edited.' : 'Pick your dates and send it for approval.' }}</CardDescription>
        </CardHeader>
        <CardContent>
          <VacationForm ref="form" :vacation="editing" :busy="busy" :error="formError" @submit="submit" @cancel="editing = null" />
        </CardContent>
      </Card>

      <Card v-if="store.balance" data-testid="balance">
        <CardHeader>
          <CardTitle class="text-base">{{ store.balance.year }} balance</CardTitle>
          <CardDescription>Working days (Mon–Fri) out of {{ store.balance.allowance }}.</CardDescription>
        </CardHeader>
        <CardContent class="space-y-2">
          <div class="h-2 overflow-hidden rounded-full bg-muted">
            <div class="h-full rounded-full bg-primary transition-all" :style="{ width: `${usedPercent}%` }" />
          </div>
          <p class="text-sm">
            <span class="text-2xl font-semibold">{{ store.balance.remaining }}</span> days left
          </p>
          <p class="text-xs text-muted-foreground">{{ store.balance.approved }} approved · {{ store.balance.pending }} pending</p>
        </CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader class="gap-3">
        <CardTitle>My requests</CardTitle>
        <Tabs v-model="filter">
          <TabsList>
            <TabsTrigger value="ALL">All</TabsTrigger>
            <TabsTrigger value="PENDING">Pending</TabsTrigger>
            <TabsTrigger value="APPROVED">Approved</TabsTrigger>
            <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent>
        <p v-if="store.loading && !store.mine.length" class="py-8 text-center text-sm text-muted-foreground">Loading…</p>
        <p v-else-if="!visible.length" class="py-8 text-center text-sm text-muted-foreground">No requests here yet.</p>
        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>Dates</TableHead>
              <TableHead>Days</TableHead>
              <TableHead>Status</TableHead>
              <TableHead class="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="v in visible" :key="v.id">
              <TableCell>
                <div class="font-medium">{{ formatRange(v.startDate, v.endDate) }}</div>
                <div v-if="v.reason" class="text-xs text-muted-foreground">{{ v.reason }}</div>
                <div v-if="v.reviewComment" class="mt-1 text-xs italic text-muted-foreground">Validator: “{{ v.reviewComment }}”</div>
              </TableCell>
              <TableCell>{{ v.workingDays }} <span class="text-xs text-muted-foreground">working</span></TableCell>
              <TableCell><StatusBadge :status="v.status" /></TableCell>
              <TableCell class="text-right">
                <div class="flex justify-end gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label="History" @click="historyFor = v"><History /></Button>
                  <template v-if="v.status === 'PENDING'">
                    <Button variant="ghost" size="icon-sm" aria-label="Edit" @click="editing = v"><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Cancel request" @click="cancel(v)"><Trash2 class="text-destructive" /></Button>
                  </template>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <Dialog :open="Boolean(historyFor)" @update:open="(o) => !o && (historyFor = null)">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ historyFor && formatRange(historyFor.startDate, historyFor.endDate) }}</DialogTitle>
        </DialogHeader>
        <HistoryList v-if="historyFor" :vacation-id="historyFor.id" />
      </DialogContent>
    </Dialog>
  </div>
</template>
