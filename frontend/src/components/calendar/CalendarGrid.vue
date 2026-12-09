<script setup>
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import { WEEKDAYS, isSameMonth, monthWeeks, vacationsOnDay, weekDays } from '@/lib/calendar.js';
import { fromIso, todayIso } from '@/lib/dates.js';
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
</script>

<template>
  <div class="overflow-hidden rounded-lg border bg-card" role="grid" :aria-label="`${view} calendar`">
    <div class="grid grid-cols-7 border-b bg-muted/50 text-center text-xs font-medium text-muted-foreground">
      <div v-for="d in WEEKDAYS" :key="d" class="py-2">{{ d }}</div>
    </div>

    <div v-for="(week, w) in weeks" :key="w" class="grid grid-cols-7 [&:not(:last-child)]:border-b">
      <div
        v-for="day in week"
        :key="day"
        role="gridcell"
        :data-date="day"
        :class="
          cn(
            'min-h-24 border-r p-1.5 last:border-r-0',
            view === 'week' && 'min-h-72',
            isWeekend(day) && 'bg-muted/30',
            view === 'month' && !isSameMonth(day, anchor) && 'text-muted-foreground/60',
          )
        "
      >
        <div class="mb-1 flex justify-end">
          <span
            :class="
              cn(
                'flex size-6 items-center justify-center rounded-full text-xs',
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
              :class="cn('w-full truncate rounded px-1.5 py-0.5 text-left text-xs font-medium transition-colors', STATUS_STYLES[v.status]?.chip)"
              :title="`${v.userName} · ${STATUS_STYLES[v.status]?.label}`"
              :data-status="v.status"
              @click="emit('select', v)"
            >
              {{ v.userName }}
            </button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
