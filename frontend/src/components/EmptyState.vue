<script setup>
defineProps({
  icon: { type: [Object, Function], required: true },
  title: { type: String, required: true },
  hint: { type: String, default: '' },
});
</script>

<template>
  <div class="flex flex-col items-center gap-2 px-4 py-12 text-center">
    <div class="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <component :is="icon" class="size-6" aria-hidden="true" />
    </div>
    <p class="font-medium">{{ title }}</p>
    <p v-if="hint" class="max-w-xs text-sm text-muted-foreground">{{ hint }}</p>
    <slot />
  </div>
</template>
