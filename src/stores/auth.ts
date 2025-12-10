import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User, AuthResponse } from '@/types'
import * as api from '@/api'

const TOKEN_KEY = 'notes_app_token'
const USER_KEY = 'notes_app_user'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<User | null>(JSON.parse(localStorage.getItem(USER_KEY) || 'null'))
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => !!token.value && !!user.value)

  function setAuth(authResponse: AuthResponse) {
    token.value = authResponse.token
    user.value = authResponse.user
    localStorage.setItem(TOKEN_KEY, authResponse.token)
    localStorage.setItem(USER_KEY, JSON.stringify(authResponse.user))
  }

  function clearAuth() {
    token.value = null
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }

  async function login(email: string, password: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const response = await api.login(email, password)
      setAuth(response)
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
      setAuth(response)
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
      setAuth(response)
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
      setAuth(response)
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Google sign-in failed'
      return false
    } finally {
      loading.value = false
    }
  }

  function logout() {
    clearAuth()
  }

  return {
    token,
    user,
    loading,
    error,
    isAuthenticated,
    login,
    register,
    googleSignIn,
    getGoogleAuthUrl,
    googleSignInWithCode,
    logout,
  }
})
