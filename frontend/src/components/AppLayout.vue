<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { CalendarDays, ClipboardList, LogOut, TreePalm } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import NotificationBell from '@/components/NotificationBell.vue';
import { initials } from '@/lib/dates.js';
import { useAuthStore } from '@/stores/auth.js';
import { useNotificationStore } from '@/stores/notifications.js';

const auth = useAuthStore();
const notifications = useNotificationStore();
const router = useRouter();

const links = computed(() => [
  auth.isValidator
    ? { to: '/review', label: 'Review requests', icon: ClipboardList }
    : { to: '/requests', label: 'My requests', icon: ClipboardList },
  { to: '/calendar', label: 'Team calendar', icon: CalendarDays },
]);

function logout() {
  auth.logout();
  notifications.clear();
  router.push({ name: 'login' });
}
</script>

<template>
  <div class="min-h-dvh">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
    >
      Skip to content
    </a>

    <header class="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div class="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:gap-6 sm:px-4">
        <div class="flex items-center gap-2 font-semibold">
          <span class="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <TreePalm class="size-4" aria-hidden="true" />
          </span>
          <span class="hidden md:inline">Vacation Manager</span>
        </div>

        <nav aria-label="Main" class="flex gap-1">
          <RouterLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            active-class="!bg-accent !text-accent-foreground"
            :aria-label="link.label"
          >
            <component :is="link.icon" class="size-4" aria-hidden="true" />
            <span class="hidden sm:inline">{{ link.label }}</span>
          </RouterLink>
        </nav>

        <div class="ml-auto flex items-center gap-1 sm:gap-3">
          <NotificationBell />
          <div class="flex items-center gap-2 border-l pl-2 sm:pl-3">
            <span
              class="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
              aria-hidden="true"
            >
              {{ initials(auth.user.name) }}
            </span>
            <div class="hidden leading-tight lg:block">
              <div class="text-sm font-medium">{{ auth.user.name }}</div>
              <div class="text-xs text-muted-foreground">{{ auth.isValidator ? 'Validator' : 'Requester' }}</div>
            </div>
            <Button variant="ghost" size="icon" class="pointer-coarse:size-11" aria-label="Log out" @click="logout">
              <LogOut />
            </Button>
          </div>
        </div>
      </div>
    </header>

    <main id="main" tabindex="-1" class="mx-auto max-w-6xl px-3 py-6 sm:px-4 sm:py-8">
      <RouterView />
    </main>
  </div>
</template>
