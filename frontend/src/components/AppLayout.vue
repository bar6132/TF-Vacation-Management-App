<script setup>
import { useRouter } from 'vue-router';
import { CalendarDays, ClipboardList, LogOut, TreePalm } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import NotificationBell from '@/components/NotificationBell.vue';
import { useAuthStore } from '@/stores/auth.js';
import { useNotificationStore } from '@/stores/notifications.js';

const auth = useAuthStore();
const notifications = useNotificationStore();
const router = useRouter();

const links = [
  auth.isValidator
    ? { to: '/review', label: 'Review requests', icon: ClipboardList }
    : { to: '/requests', label: 'My requests', icon: ClipboardList },
  { to: '/calendar', label: 'Team calendar', icon: CalendarDays },
];

function logout() {
  auth.logout();
  notifications.clear();
  router.push({ name: 'login' });
}
</script>

<template>
  <div class="min-h-screen">
    <header class="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
      <div class="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <div class="flex items-center gap-2 font-semibold">
          <TreePalm class="size-5 text-primary" />
          Vacation Manager
        </div>

        <nav class="flex gap-1">
          <RouterLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            active-class="!bg-accent !text-accent-foreground font-medium"
          >
            <component :is="link.icon" class="size-4" />
            {{ link.label }}
          </RouterLink>
        </nav>

        <div class="ml-auto flex items-center gap-3">
          <NotificationBell />
          <div class="hidden text-right leading-tight sm:block">
            <div class="text-sm font-medium">{{ auth.user.name }}</div>
            <Badge variant="secondary" class="text-[10px]">{{ auth.isValidator ? 'Validator' : 'Requester' }}</Badge>
          </div>
          <Button variant="ghost" size="icon" aria-label="Log out" @click="logout">
            <LogOut />
          </Button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-4 py-6">
      <RouterView />
    </main>
  </div>
</template>
