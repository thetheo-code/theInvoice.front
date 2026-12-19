<script setup lang="ts">
const { isLoggedIn } = useAuth()
</script>

<template>
  <div class="app">
    <AppHeader />
    <main class="app-main" :class="{ 'app-main--padded': isLoggedIn }">
      <NuxtPage />
    </main>
  </div>
</template>

<style scoped>
.app { min-height: 100vh; display: flex; flex-direction: column; background: var(--color-bg); }
.app-main { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.app-main--padded { padding: var(--space-m); display: block; }
</style>
