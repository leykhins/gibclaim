<template>
  <NuxtLayout>
    <NuxtPage />
    <Toaster position="bottom-right" close-button />
  </NuxtLayout>
</template>

<script setup>
  import 'vue-sonner/style.css'
  import { Toaster } from '@/components/ui/sonner'
</script>
