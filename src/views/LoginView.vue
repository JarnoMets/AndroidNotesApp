<template>
  <div class="auth-container">
    <div class="auth-card">
      <div class="auth-header">
        <div class="logo">📝</div>
        <h1>Notes</h1>
        <p>Sign in to continue</p>
      </div>

      <div v-if="authStore.error" class="error-message">
        {{ authStore.error }}
      </div>

      <form @submit.prevent="handleLogin">
        <div class="form-group">
          <label for="email">Email</label>
          <input
            id="email"
            v-model="email"
            type="email"
            required
            placeholder="your@email.com"
            :disabled="authStore.loading"
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label for="password">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            required
            placeholder="••••••••"
            :disabled="authStore.loading"
            autocomplete="current-password"
          />
        </div>

        <button type="submit" class="btn btn-primary" :disabled="authStore.loading">
          {{ authStore.loading ? 'Signing in...' : 'Sign In' }}
        </button>
      </form>

      <div class="divider">
        <span>or</span>
      </div>

      <button 
        type="button" 
        class="btn btn-google" 
        :disabled="authStore.loading || googleLoading"
        @click="handleGoogleSignIn"
      >
        <svg class="google-icon" viewBox="0 0 24 24" width="20" height="20">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        {{ googleLoading ? 'Signing in...' : 'Continue with Google' }}
      </button>

      <p class="auth-switch">
        Don't have an account?
        <router-link to="/register">Register</router-link>
      </p>
    </div>

    <!-- Google Auth WebView Modal -->
    <div v-if="showGoogleModal" class="modal-overlay" @click="closeGoogleModal">
      <div class="google-modal" @click.stop>
        <div class="modal-header">
          <h3>Sign in with Google</h3>
          <button class="close-btn" @click="closeGoogleModal">×</button>
        </div>
        <div class="modal-body">
          <p v-if="googleAuthUrl">Opening Google Sign-In...</p>
          <p v-else>Loading...</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { nativeGoogleSignIn, isAndroid } from '@/api/googleSignIn'
import { GOOGLE_WEB_CLIENT_ID } from '@/config/google'

const router = useRouter()
const authStore = useAuthStore()

const email = ref('')
const password = ref('')
const googleLoading = ref(false)
const showGoogleModal = ref(false)
const googleAuthUrl = ref('')

const handleLogin = async () => {
  const success = await authStore.login(email.value, password.value)
  if (success) {
    router.push('/notes')
  }
}

const handleGoogleSignIn = async () => {
  googleLoading.value = true
  authStore.error = null
  
  try {
    if (isAndroid()) {
      try {
        const idToken = await nativeGoogleSignIn(GOOGLE_WEB_CLIENT_ID)
        const success = await authStore.googleSignIn(idToken)
        if (success) {
          router.push('/notes')
        }
      } catch (nativeError: any) {
        authStore.error = nativeError?.message || 'Google Sign-In failed'
      }
    } else {
      authStore.error = 'Google Sign-In is only available on Android'
    }
  } catch (e: any) {
    authStore.error = e?.message || 'Failed to start Google sign-in'
  } finally {
    googleLoading.value = false
  }
}

const closeGoogleModal = () => {
  showGoogleModal.value = false
  googleAuthUrl.value = ''
}
</script>

<style scoped>
.auth-container {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: var(--bg-primary);
}

.auth-card {
  background: var(--bg-secondary);
  border-radius: 16px;
  padding: 2rem;
  width: 100%;
  max-width: 360px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
}

.auth-header {
  text-align: center;
  margin-bottom: 2rem;
}

.logo {
  font-size: 3rem;
  margin-bottom: 0.5rem;
}

.auth-header h1 {
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 0.5rem;
}

.auth-header p {
  color: var(--text-secondary);
  font-size: 0.9rem;
  margin: 0;
}

.error-message {
  background: rgba(248, 81, 73, 0.15);
  color: var(--danger);
  padding: 0.75rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  font-size: 0.875rem;
  border: 1px solid rgba(248, 81, 73, 0.3);
  max-height: 300px;
  overflow-y: auto;
  word-break: break-word;
  white-space: pre-wrap;
  font-family: 'Courier New', monospace;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: var(--text-secondary);
  font-size: 0.875rem;
}

.form-group input {
  width: 100%;
  padding: 0.875rem;
  border: 1px solid var(--border-primary);
  border-radius: 8px;
  font-size: 16px;
  background: var(--bg-tertiary);
  color: var(--text-primary);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-group input::placeholder {
  color: var(--text-muted);
}

.form-group input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-light);
}

.form-group input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.875rem;
  border-radius: 8px;
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
  margin-top: 1rem;
}

.btn-primary {
  background: var(--accent);
  color: white;
  margin-top: 1.5rem;
}

.btn-primary:hover:not(:disabled) {
  background: var(--accent-hover);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-google {
  background: var(--bg-tertiary);
  color: var(--text-primary);
  border: 1px solid var(--border-primary);
}

.btn-google:hover:not(:disabled) {
  background: var(--bg-hover);
}

.btn-google:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.google-icon {
  flex-shrink: 0;
}

.divider {
  display: flex;
  align-items: center;
  margin: 1.5rem 0;
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--border-primary);
}

.divider span {
  padding: 0 1rem;
  color: var(--text-muted);
  font-size: 0.875rem;
}

.auth-switch {
  text-align: center;
  margin-top: 1.5rem;
  color: var(--text-muted);
  font-size: 0.875rem;
}

.auth-switch a {
  color: var(--accent);
  text-decoration: none;
  font-weight: 600;
}

/* Google Auth Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.google-modal {
  background: var(--bg-secondary);
  border-radius: 16px;
  width: 100%;
  max-width: 360px;
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--border-primary);
}

.modal-header h3 {
  margin: 0;
  font-size: 1.1rem;
  color: var(--text-primary);
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 1.5rem;
  cursor: pointer;
  padding: 0.25rem;
  line-height: 1;
}

.modal-body {
  padding: 2rem;
  text-align: center;
  color: var(--text-secondary);
}
</style>
