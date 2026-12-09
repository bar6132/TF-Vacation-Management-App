<script setup>
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { ChevronLeft, ChevronRight, Download } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CalendarGrid from '@/components/calendar/CalendarGrid.vue';
import VacationDetailDialog from '@/components/VacationDetailDialog.vue';
import { calendarApi } from '@/api/endpoints.js';
import { errorMessage } from '@/api/http.js';
import { periodTitle } from '@/lib/calendar.js';
import { addDaysIso, todayIso } from '@/lib/dates.js';
import { STATUS_STYLES } from '@/lib/status.js';
import { useAuthStore } from '@/stores/auth.js';
import { useCalendarStore } from '@/stores/calendar.js';

const calendar = useCalendarStore();
const auth = useAuthStore();

const selected = ref(null);
const busy = ref(false);
const title = computed(() => periodTitle(calendar.view, calendar.anchor));

const safely = (action) => action().catch((e) => toast.error(errorMessage(e)));
onMounted(() => safely(() => calendar.load()));

async function decide({ id, decision, comment }) {
  busy.value = true;
  try {
    await calendar.review(id, decision, comment);
    toast.success(decision === 'approve' ? 'Request approved' : 'Request rejected');
    selected.value = null;
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    busy.value = false;
  }
}

/** Download approved team vacations for the next 12 months as an .ics file. */
async function exportIcs() {
  try {
    const from = todayIso();
    const response = await calendarApi.exportIcs(from, addDaysIso(from, 365));
    const url = URL.createObjectURL(response.data);
    const link = Object.assign(document.createElement('a'), { href: url, download: 'team-vacations.ics' });
    link.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    toast.error(errorMessage(e));
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="mr-2 text-xl font-semibold" data-testid="period-title">{{ title }}</h1>
      <div class="flex items-center gap-1">
        <Button variant="outline" size="icon-sm" aria-label="Previous" @click="safely(() => calendar.prev())"><ChevronLeft /></Button>
        <Button variant="outline" size="sm" @click="safely(() => calendar.today())">Today</Button>
        <Button variant="outline" size="icon-sm" aria-label="Next" @click="safely(() => calendar.next())"><ChevronRight /></Button>
      </div>

      <Tabs :model-value="calendar.view" class="ml-auto" @update:model-value="(v) => safely(() => calendar.setView(v))">
        <TabsList>
          <TabsTrigger value="month">Month</TabsTrigger>
          <TabsTrigger value="week">Week</TabsTrigger>
        </TabsList>
      </Tabs>
      <Button variant="outline" size="sm" @click="exportIcs"><Download /> Export .ics</Button>
    </div>

    <div class="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      <span class="flex items-center gap-1.5"><span class="inline-block h-3 w-5 rounded-sm" :class="STATUS_STYLES.APPROVED.chip" /> Approved</span>
      <span class="flex items-center gap-1.5"><span class="inline-block h-3 w-5 rounded-sm" :class="STATUS_STYLES.PENDING.chip" /> Pending</span>
      <span v-if="calendar.loading">Loading…</span>
    </div>

    <CalendarGrid :view="calendar.view" :anchor="calendar.anchor" :vacations="calendar.vacations" @select="selected = $event" />

    <VacationDetailDialog :vacation="selected" :can-review="auth.isValidator" :busy="busy" @close="selected = null" @decide="decide" />
  </div>
</template>
