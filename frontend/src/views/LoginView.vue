<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CalendarCheck, Eye, EyeOff, LoaderCircle, ShieldCheck, TreePalm, Users } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/api/http.js';
import { initials } from '@/lib/dates.js';
import { useAuthStore } from '@/stores/auth.js';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const error = ref('');
const busy = ref(false);

// Demo accounts (seeded by `npm run seed`): one click fills the form.
const demoAccounts = [
  { name: 'Victor Validator', role: 'Validator', email: 'validator@example.com' },
  { name: 'Alice Adams', role: 'Requester', email: 'alice@example.com' },
  { name: 'Bob Brown', role: 'Requester', email: 'bob@example.com' },
  { name: 'Carol Clark', role: 'Requester', email: 'carol@example.com' },
];

const highlights = [
  { icon: CalendarCheck, text: 'Request time off in a few clicks' },
  { icon: Users, text: 'See who is away on a shared team calendar' },
  { icon: ShieldCheck, text: 'Clear approvals with a recorded history' },
];

function fillDemo(account) {
  email.value = account.email;
  password.value = 'Password123!';
  error.value = '';
}

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    await auth.login(email.value, password.value);
    const target = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : auth.homeRoute;
    router.replace(target);
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
    <!-- Brand panel: desktop only, so small screens go straight to the form -->
    <aside class="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
      <div class="flex items-center gap-2 text-lg font-semibold">
        <span class="flex size-9 items-center justify-center rounded-lg bg-white/15"><TreePalm class="size-5" aria-hidden="true" /></span>
        Vacation Manager
      </div>
      <div class="space-y-6">
        <h2 class="max-w-md text-4xl font-semibold leading-tight tracking-tight">Time off, planned without the back-and-forth.</h2>
        <ul class="space-y-3">
          <li v-for="h in highlights" :key="h.text" class="flex items-center gap-3">
            <component :is="h.icon" class="size-5 shrink-0" aria-hidden="true" />
            {{ h.text }}
          </li>
        </ul>
      </div>
      <p class="text-sm text-primary-foreground">Demo environment · seeded sample data</p>
      <div class="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-white/10" aria-hidden="true" />
      <div class="pointer-events-none absolute -bottom-32 right-10 size-96 rounded-full bg-white/5" aria-hidden="true" />
    </aside>

    <main class="flex items-center justify-center p-4 sm:p-8">
      <div class="w-full max-w-sm">
        <div class="mb-8 flex items-center gap-2 font-semibold lg:hidden">
          <span class="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><TreePalm class="size-5" aria-hidden="true" /></span>
          Vacation Manager
        </div>

        <h1 class="text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p class="mt-1 text-sm text-muted-foreground">Sign in to request and follow vacations.</p>

        <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="email">Email</Label>
            <Input id="email" v-model="email" type="email" autocomplete="username" inputmode="email" required autofocus class="h-11" />
          </div>
          <div class="space-y-2">
            <Label for="password">Password</Label>
            <div class="relative">
              <Input id="password" v-model="password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" required class="h-11 pr-11" />
              <button
                type="button"
                class="absolute right-0 top-0 flex size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <component :is="showPassword ? EyeOff : Eye" class="size-4" />
              </button>
            </div>
          </div>
          <p v-if="error" role="alert" class="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{{ error }}</p>
          <Button type="submit" class="h-11 w-full" :disabled="busy || !email || !password">
            <LoaderCircle v-if="busy" class="animate-spin" />
            {{ busy ? 'Signing in…' : 'Sign in' }}
          </Button>
        </form>

        <section class="mt-8" aria-labelledby="demo-title">
          <h2 id="demo-title" class="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Try a demo account</h2>
          <ul class="grid gap-2">
            <li v-for="a in demoAccounts" :key="a.email">
              <button
                type="button"
                class="flex min-h-12 w-full items-center gap-3 rounded-lg border bg-card px-3 text-left transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                @click="fillDemo(a)"
              >
                <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{{ initials(a.name) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-medium">{{ a.name }}</span>
                  <span class="block truncate text-xs text-muted-foreground">{{ a.email }}</span>
                </span>
                <span class="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{{ a.role }}</span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </main>
  </div>
</template>
