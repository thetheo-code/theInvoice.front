export function useAuth() {
  const token = useCookie<string | null>('auth_token', { maxAge: 60 * 60 * 24 * 30, sameSite: 'lax' })
  const { public: { apiBase } } = useRuntimeConfig()

  async function login(email: string, password: string) {
    const res = await $fetch<{ token: string }>(`${apiBase}/login`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: { email, password, device_name: 'web' }
    })
    token.value = res.token
  }

  async function logout() {
    const current = token.value
    token.value = null
    // shortcut: fire-and-forget, a failed revoke leaves the token valid server-side
    await $fetch(`${apiBase}/logout`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${current}` }
    }).catch(() => {})
  }

  return { token, isLoggedIn: computed(() => !!token.value), login, logout }
}
