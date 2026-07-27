import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User, AuthResponse } from '@/types'
import * as api from '@/api'
import { disconnectRealtime } from '@/composables/useRealtimeEvents'

const TOKEN_KEY = 'notes_app_token'
const USER_KEY = 'notes_app_user'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<User | null>(JSON.parse(localStorage.getItem(USER_KEY) || 'null'))
  const loading = ref(false)
  const error = ref<string | null>(null)
  const sessionReady = ref(false)

  const isAuthenticated = computed(() => !!token.value && !!user.value)

  async function setAuth(authResponse: AuthResponse) {
    token.value = authResponse.token
    user.value = authResponse.user
    localStorage.setItem(TOKEN_KEY, authResponse.token)
    localStorage.setItem(USER_KEY, JSON.stringify(authResponse.user))
    await api.setAuthToken(authResponse.token)
  }

  async function clearAuth() {
    disconnectRealtime()
    token.value = null
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    try {
      await api.clearAuthToken()
    } catch {
      // Ignore — Rust state may already be empty
    }
  }

  /** Restore JWT into Rust ApiState after app relaunch. */
  async function restoreSession(): Promise<void> {
    if (token.value) {
      try {
        await api.setAuthToken(token.value)
      } catch {
        await clearAuth()
      }
    }
    sessionReady.value = true
  }

  async function login(email: string, password: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const response = await api.login(email, password)
      await setAuth(response)
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Login failed'
      return false
    } finally {
      loading.value = false
    }
  }

  async function register(email: string, password: string, name: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const response = await api.register(email, password, name)
      await setAuth(response)
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Registration failed'
      return false
    } finally {
      loading.value = false
    }
  }

  async function googleSignIn(idToken: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const response = await api.googleAuth(idToken)
      await setAuth(response)
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Google sign-in failed'
      return false
    } finally {
      loading.value = false
    }
  }

  async function getGoogleAuthUrl(): Promise<string | null> {
    try {
      return await api.getGoogleAuthUrl()
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to get Google auth URL'
      return null
    }
  }

  async function googleSignInWithCode(code: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const response = await api.googleAuthCode(code)
      await setAuth(response)
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Google sign-in failed'
      return false
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    await clearAuth()
  }

  return {
    token,
    user,
    loading,
    error,
    sessionReady,
    isAuthenticated,
    restoreSession,
    login,
    register,
    googleSignIn,
    getGoogleAuthUrl,
    googleSignInWithCode,
    logout,
  }
})
