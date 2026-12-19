<script setup lang="ts">
const { login } = useAuth()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await login(email.value, password.value)
    await navigateTo('/')
  } catch (e: any) {
    error.value = e?.data?.errors?.email?.[0] ?? e?.data?.message ?? 'Login fehlgeschlagen.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login">
    <div class="login-body">
      <div class="login-image" />
      <form class="login-form" @submit.prevent="submit">
        <h1 class="heading">Anmelden</h1>
        <input v-model="email" class="field" type="email" required autocomplete="username" placeholder="E-Mail" aria-label="E-Mail">
        <input v-model="password" class="field" type="password" required autocomplete="current-password" placeholder="Passwort" aria-label="Passwort">
        <p v-if="error" role="alert" class="alert">{{ error }}</p>
        <button type="submit" :disabled="loading" class="btn login-btn">
          {{ loading ? '…' : 'Anmelden' }} <span aria-hidden="true">↗</span>
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.login-body { flex: 1; display: flex; min-height: 0; }
.login-image { flex: 1; background: url(/login-bg.jpg) center / cover no-repeat; }
.login-form {
  width: 25%;
  min-width: 320px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: var(--space-s);
  padding: var(--space-l);
}
.login-btn { align-self: flex-start; margin-top: var(--space-xs); }
</style>
