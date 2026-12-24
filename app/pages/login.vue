<script setup lang="ts">
const { login } = useAuth()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  // Punkte sollen immer mindestens einmal komplett hüpfen, auch wenn der Server schneller antwortet
  const minDots = new Promise(resolve => setTimeout(resolve, 1000))
  try {
    await Promise.all([login(email.value, password.value), minDots])
    await navigateTo('/')
  } catch (e: any) {
    await minDots
    error.value = e?.data?.retry_after
      ? `Zu viele Versuche. Bitte in ${e.data.retry_after} Sekunden erneut versuchen.`
      : e?.data?.errors?.email?.[0] ?? e?.data?.message ?? 'Login fehlgeschlagen.'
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
        <Transition name="toast">
          <p v-if="error" role="alert" class="alert toast">{{ error }}</p>
        </Transition>
        <button type="submit" :disabled="loading" class="btn login-btn" :aria-busy="loading">
          <!-- Label bleibt im Layout (nur unsichtbar), damit die Buttonbreite gleich bleibt -->
          <span class="label" :class="{ busy: loading }">Anmelden <span class="arrow" aria-hidden="true">→</span></span>
          <span v-if="loading" class="dots" aria-hidden="true"><i /><i /><i /></span>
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
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}
.login-btn {
  align-self: flex-start;
  margin-top: var(--space-xs);
  position: relative;
  /* bewusst etwas langsamer als nötig */
  transition: background 350ms var(--ease-out), color 350ms var(--ease-out), transform 200ms var(--ease-out);
}
.label { display: inline-flex; align-items: center; gap: 10px; transition: opacity 150ms; }
.label.busy { opacity: 0; }
.dots { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 5px; }
.dots i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: hop 900ms var(--ease-out) infinite; }
.dots i:nth-child(2) { animation-delay: 120ms; }
.dots i:nth-child(3) { animation-delay: 240ms; }
@keyframes hop { 0%, 60%, 100% { transform: translateY(0); } 25% { transform: translateY(-5px); } }
/* Fehlermeldung fährt oben rechts rein und auf demselben Weg wieder raus */
.toast {
  position: fixed;
  top: calc(var(--header-height) + var(--space-s));
  right: var(--space-m);
  z-index: 20;
  max-width: 360px;
  padding: var(--space-s) var(--space-m);
  background: var(--color-bg);
  border: 1px solid var(--color-error);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.08);
}
.toast-enter-active { transition: transform 450ms cubic-bezier(0.32, 0.72, 0, 1), opacity 300ms var(--ease-out); }
.toast-leave-active { transition: transform 250ms var(--ease-out), opacity 250ms var(--ease-out); }
.toast-enter-from, .toast-leave-to { transform: translateX(calc(100% + var(--space-m))); opacity: 0; }
.arrow { display: inline-block; transition: transform 450ms var(--ease-out); }
.login-btn:active:not(:disabled) { transform: scale(0.97); }
@media (hover: hover) and (pointer: fine) {
  .login-btn:hover:not(:disabled) .arrow { transform: translateX(5px); }
}
@media (prefers-reduced-motion: reduce) {
  .login-btn, .arrow { transition: background 350ms, color 350ms; }
  .login-btn:active:not(:disabled), .login-btn:hover:not(:disabled) .arrow { transform: none; }
  .dots i { animation-name: blink; }
  .toast-enter-from, .toast-leave-to { transform: none; }
}
@keyframes blink { 25% { opacity: 0.3; } }
</style>
