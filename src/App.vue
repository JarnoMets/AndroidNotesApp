<template>
  <div class="app">
    <router-view />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

onMounted(async () => {
  await authStore.restoreSession()
  if (authStore.token && !authStore.user) {
    await authStore.logout()
  }
})
</script>

<style scoped>
.app {
  min-height: 100%;
  background: var(--bg-primary);
  color: var(--text-primary);
}
</style>
