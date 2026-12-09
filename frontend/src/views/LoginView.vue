<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { TreePalm } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/stores/auth.js';
import { errorMessage } from '@/api/http.js';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

// Demo accounts (seeded by `npm run seed`): one click fills the form.
const demoAccounts = [
  { label: 'Requester - Alice', email: 'alice@example.com' },
  { label: 'Requester - Bob', email: 'bob@example.com' },
  { label: 'Requester - Carol', email: 'carol@example.com' },
  { label: 'Validator - Victor', email: 'validator@example.com' },
];

function fillDemo(account) {
  email.value = account.email;
  password.value = 'Password123!';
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
  <div class="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/10 via-background to-background p-4">
    <Card class="w-full max-w-md">
      <CardHeader class="text-center">
        <div class="mx-auto mb-2 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <TreePalm class="size-6" />
        </div>
        <CardTitle class="text-2xl">Vacation Manager</CardTitle>
        <CardDescription>Sign in to request and follow vacations.</CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="email">Email</Label>
            <Input id="email" v-model="email" type="email" autocomplete="username" required autofocus />
          </div>
          <div class="space-y-2">
            <Label for="password">Password</Label>
            <Input id="password" v-model="password" type="password" autocomplete="current-password" required />
          </div>
          <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
          <Button type="submit" class="w-full" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</Button>
        </form>

        <div class="mt-6 border-t pt-4">
          <p class="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Demo accounts</p>
          <div class="grid grid-cols-2 gap-2">
            <Button v-for="a in demoAccounts" :key="a.email" type="button" variant="outline" size="sm" @click="fillDemo(a)">
              {{ a.label }}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
