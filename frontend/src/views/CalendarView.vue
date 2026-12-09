<script setup>
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { ChevronLeft, ChevronRight, Download, LoaderCircle } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CalendarGrid from '@/components/calendar/CalendarGrid.vue';
import PageHeader from '@/components/PageHeader.vue';
import StatusIcon from '@/components/StatusIcon.vue';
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
  <PageHeader title="Team calendar" :subtitle="auth.isValidator ? 'Who is away, and when. Click a vacation to review it.' : 'Who is away, and when.'">
    <Button variant="outline" class="min-h-10" @click="exportIcs"><Download /> Export .ics</Button>
  </PageHeader>

  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <div class="flex items-center gap-1">
        <Button variant="outline" size="icon" class="pointer-coarse:size-11" aria-label="Previous" @click="safely(() => calendar.prev())"><ChevronLeft /></Button>
        <Button variant="outline" class="min-h-9 pointer-coarse:min-h-11" @click="safely(() => calendar.today())">Today</Button>
        <Button variant="outline" size="icon" class="pointer-coarse:size-11" aria-label="Next" @click="safely(() => calendar.next())"><ChevronRight /></Button>
      </div>
      <h2 class="min-w-40 text-lg font-semibold tabular" data-testid="period-title" aria-live="polite">{{ title }}</h2>
      <LoaderCircle v-if="calendar.loading" class="size-4 animate-spin text-muted-foreground" aria-label="Loading" />

      <Tabs :model-value="calendar.view" class="ml-auto" @update:model-value="(v) => safely(() => calendar.setView(v))">
        <TabsList>
          <TabsTrigger value="month" class="min-h-9">Month</TabsTrigger>
          <TabsTrigger value="week" class="min-h-9">Week</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>

    <ul class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Legend">
      <li class="flex items-center gap-1.5">
        <span class="inline-flex h-5 w-7 items-center justify-center rounded" :class="STATUS_STYLES.APPROVED.chip"><StatusIcon status="APPROVED" /></span>
        Approved
      </li>
      <li class="flex items-center gap-1.5">
        <span class="inline-flex h-5 w-7 items-center justify-center rounded" :class="STATUS_STYLES.PENDING.chip"><StatusIcon status="PENDING" /></span>
        Pending approval
      </li>
      <li class="flex items-center gap-1.5">
        <span class="flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{{ new Date().getDate() }}</span>
        Today
      </li>
    </ul>

    <CalendarGrid :view="calendar.view" :anchor="calendar.anchor" :vacations="calendar.vacations" @select="selected = $event" />

    <VacationDetailDialog :vacation="selected" :can-review="auth.isValidator" :busy="busy" @close="selected = null" @decide="decide" />
  </div>
</template>
