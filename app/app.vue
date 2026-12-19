<template>
  <div style="background: #fff; min-height: 100vh">
    <nav style="display: flex; gap: 24px; padding: 16px; border-bottom: 1px solid #ddd">
      <NuxtLink to="/">DASHBOARD</NuxtLink>
      <NuxtLink to="/ausgangsrechnungen">AUSGANGSRECHNUNGEN</NuxtLink>
      <NuxtLink to="/eingangsrechnungen">EINGANGSRECHNUNGEN</NuxtLink>
      <NuxtLink to="/kontakte">KONTAKTE</NuxtLink>
    </nav>
    <main style="padding: 16px">
      <NuxtPage />
    </main>
  </div>
</template>
