<script setup>
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import StatusIcon from '@/components/StatusIcon.vue';
import { WEEKDAYS, isSameMonth, monthWeeks, vacationsOnDay, weekDays } from '@/lib/calendar.js';
import { formatRange, fromIso, initials, todayIso } from '@/lib/dates.js';
import { STATUS_STYLES } from '@/lib/status.js';

const props = defineProps({
  view: { type: String, required: true }, // 'month' | 'week'
  anchor: { type: String, required: true },
  vacations: { type: Array, required: true },
});
const emit = defineEmits(['select']);

const today = computed(() => todayIso());
const weeks = computed(() => (props.view === 'week' ? [weekDays(props.anchor)] : monthWeeks(props.anchor)));
const dayNumber = (iso) => fromIso(iso).getDate();
const isWeekend = (iso) => [0, 6].includes(fromIso(iso).getDay());
const dayLabel = (iso) => fromIso(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
</script>

<template>
  <div class="overflow-hidden rounded-xl border bg-card shadow-sm" role="grid" :aria-label="`${view} calendar`">
    <div class="grid grid-cols-7 border-b bg-muted/60 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground" role="row">
      <div v-for="d in WEEKDAYS" :key="d" class="py-2" role="columnheader">{{ d }}</div>
    </div>

    <div v-for="(week, w) in weeks" :key="w" class="grid grid-cols-7 [&:not(:last-child)]:border-b" role="row">
      <div
        v-for="day in week"
        :key="day"
        role="gridcell"
        :data-date="day"
        :aria-label="dayLabel(day)"
        :class="
          cn(
            'min-h-20 min-w-0 border-r p-1 last:border-r-0 sm:min-h-28 sm:p-1.5',
            view === 'week' && 'min-h-72',
            isWeekend(day) && 'bg-muted/40',
            day === today && 'bg-accent/60',
            view === 'month' && !isSameMonth(day, anchor) && 'bg-muted/20 text-muted-foreground',
          )
        "
      >
        <div class="mb-1 flex justify-end">
          <span
            :class="
              cn(
                'flex size-6 items-center justify-center rounded-full text-xs tabular',
                day === today && 'bg-primary font-semibold text-primary-foreground',
              )
            "
            :aria-current="day === today ? 'date' : undefined"
            :data-today="day === today || undefined"
          >
            {{ dayNumber(day) }}
          </span>
        </div>

        <ul class="space-y-1">
          <li v-for="v in vacationsOnDay(vacations, day)" :key="v.id">
            <button
              type="button"
              :class="
                cn(
                  'flex w-full min-w-0 items-center justify-center gap-1 rounded px-1 py-0.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 sm:justify-start sm:px-1.5',
                  STATUS_STYLES[v.status]?.chip,
                )
              "
              :aria-label="`${v.userName}, ${STATUS_STYLES[v.status]?.label}, ${formatRange(v.startDate, v.endDate)}`"
              :data-status="v.status"
              @click="emit('select', v)"
            >
              <StatusIcon :status="v.status" class="hidden sm:block" />
              <!-- Narrow screens have no room for names: show initials, the label keeps the full name -->
              <span class="truncate sm:hidden">{{ initials(v.userName) }}</span>
              <span class="hidden truncate sm:inline">{{ v.userName }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
