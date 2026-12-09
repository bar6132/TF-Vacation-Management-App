<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import { Bell, BellOff } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNotificationStore } from '@/stores/notifications.js';
import { formatDateTime } from '@/lib/dates.js';

const store = useNotificationStore();
let timer;

const refresh = () => store.load().catch(() => {}); // a missed poll is not worth an error

onMounted(() => {
  refresh();
  timer = setInterval(refresh, 30_000);
});
onBeforeUnmount(() => clearInterval(timer));

function onOpenChange(open) {
  if (open) refresh();
  else if (store.unread) store.markAllRead().catch(() => {}); // read once the panel closes
}
</script>

<template>
  <Popover @update:open="onOpenChange">
    <PopoverTrigger as-child>
      <Button variant="ghost" size="icon" class="relative pointer-coarse:size-11" :aria-label="store.unread ? `Notifications, ${store.unread} unread` : 'Notifications'">
        <Bell />
        <span
          v-if="store.unread"
          class="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-white"
          data-testid="unread-count"
        >
          {{ store.unread > 9 ? '9+' : store.unread }}
        </span>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" class="w-80 p-0">
      <div class="border-b px-3 py-2 text-sm font-semibold">Notifications</div>
      <div v-if="!store.items.length" class="flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-muted-foreground">
        <BellOff class="size-6" aria-hidden="true" />
        You're all caught up.
      </div>
      <ul v-else class="max-h-80 divide-y overflow-y-auto">
        <li v-for="n in store.items" :key="n.id" class="flex gap-2 px-3 py-2.5 text-sm" :class="{ 'bg-accent/60': !n.read }">
          <span class="mt-1.5 size-2 shrink-0 rounded-full" :class="n.read ? 'bg-transparent' : 'bg-primary'" aria-hidden="true" />
          <div>
          <p>{{ n.message }}</p>
          <p class="mt-0.5 text-xs text-muted-foreground">{{ formatDateTime(n.createdAt) }}</p>
          </div>
        </li>
      </ul>
    </PopoverContent>
  </Popover>
</template>
