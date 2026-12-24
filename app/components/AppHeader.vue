<script setup lang="ts">
const { logout } = useAuth()
// an der Route statt am Token, damit Menü und Seite im selben Moment wechseln
const route = useRoute()
const isLoggedIn = computed(() => route.path !== '/login')

async function onLogout() {
  await logout()
  await navigateTo('/login')
}
</script>

<template>
  <header class="app-header">
    <NuxtLink to="/" class="brand">The<b>Invoice</b></NuxtLink>
    <!-- Menü je nach Zustand: eingeloggt = Navigation, sonst nur Logo -->
    <template v-if="isLoggedIn">
      <nav class="app-nav">
        <NuxtLink to="/">Dashboard</NuxtLink>
        <NuxtLink to="/ausgangsrechnungen">Ausgangsrechnungen</NuxtLink>
        <NuxtLink to="/eingangsrechnungen">Eingangsrechnungen</NuxtLink>
        <NuxtLink to="/kontakte">Kontakte</NuxtLink>
      </nav>
      <button class="btn app-logout" @click="onLogout">Logout</button>
    </template>
  </header>
</template>

<style scoped>
.brand { color: inherit; text-decoration: none; }
.app-nav { display: flex; gap: var(--space-m); margin-left: var(--space-l); font-size: var(--font-size-nav); text-transform: uppercase; letter-spacing: 0.07em; }
.app-nav a { color: var(--color-muted); text-decoration: none; }
.app-nav a.router-link-exact-active { color: var(--color-text); font-weight: var(--font-weight-semibold); }
.app-logout { margin-left: auto; padding: var(--space-xs) var(--space-m); font-size: var(--font-size-nav); text-transform: uppercase; letter-spacing: 0.07em; }
</style>
