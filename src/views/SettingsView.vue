<template>
  <div class="settings-view">
    <header class="header">
      <button class="icon-btn" @click="router.push('/notes')">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      <h1>Settings</h1>
      <div class="header-spacer"></div>
    </header>

    <div class="settings-content">
      <!-- User Section -->
      <section class="settings-section">
        <h2>Account</h2>
        <div class="user-card">
          <div class="user-avatar">
            {{ authStore.user?.name?.charAt(0).toUpperCase() }}
          </div>
          <div class="user-info">
            <span class="user-name">{{ authStore.user?.name }}</span>
            <span class="user-email">{{ authStore.user?.email }}</span>
          </div>
        </div>
      </section>

      <!-- Server Section -->
      <section class="settings-section">
        <h2>Server</h2>
        <div class="setting-item">
          <label>API URL</label>
          <input
            v-model="apiUrl"
            type="url"
            placeholder="https://notes.example.com/api"
            @blur="saveApiUrl"
          />
          <p class="setting-description">The URL of your Notes backend server.</p>
        </div>
      </section>

      <!-- About Section -->
      <section class="settings-section">
        <h2>About</h2>
        <div class="about-info">
          <div class="about-row">
            <span>Version</span>
            <span>0.1.0</span>
          </div>
          <div class="about-row">
            <span>Built with</span>
            <span>Tauri + Vue</span>
          </div>
        </div>
      </section>

      <!-- Danger Zone -->
      <section class="settings-section danger-zone">
        <h2>Danger Zone</h2>
        <button class="btn btn-danger" @click="handleLogout">
          Sign Out
        </button>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import * as api from '@/api'

const router = useRouter()
const authStore = useAuthStore()

const apiUrl = ref('')

async function loadSettings() {
  try {
    apiUrl.value = await api.getApiUrl()
  } catch (e) {
    console.error('Failed to load API URL:', e)
  }
}

async function saveApiUrl() {
  try {
    await api.setApiUrl(apiUrl.value)
  } catch (e) {
    console.error('Failed to save API URL:', e)
  }
}

function handleLogout() {
  authStore.logout()
  router.push('/login')
}

onMounted(() => {
  loadSettings()
})
</script>

<style scoped>
.settings-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--bg-primary);
}

.header {
  display: flex;
  align-items: center;
  padding: 0.5rem;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-primary);
  position: sticky;
  top: 0;
  z-index: 10;
}

.header h1 {
  flex: 1;
  text-align: center;
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}

.header-spacer {
  width: 44px;
}

.icon-btn {
  background: transparent;
  border: none;
  padding: 0.625rem;
  cursor: pointer;
  color: var(--text-secondary);
  border-radius: 8px;
  transition: background 0.2s;
}

.icon-btn:hover {
  background: var(--bg-hover);
}

.settings-content {
  flex: 1;
  padding: 1rem;
}

.settings-section {
  margin-bottom: 2rem;
}

.settings-section h2 {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin: 0 0 0.75rem;
  padding: 0 0.25rem;
}

/* User Card */
.user-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: var(--bg-secondary);
  border-radius: 12px;
}

.user-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--accent);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 1.25rem;
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.user-name {
  font-weight: 600;
  color: var(--text-primary);
}

.user-email {
  font-size: 0.875rem;
  color: var(--text-muted);
}

/* Setting Item */
.setting-item {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 1rem;
}

.setting-item label {
  display: block;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 0.5rem;
}

.setting-item input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid var(--border-primary);
  border-radius: 8px;
  font-size: 16px;
  background: var(--bg-tertiary);
  color: var(--text-primary);
}

.setting-item input:focus {
  outline: none;
  border-color: var(--accent);
}

.setting-description {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin: 0.5rem 0 0;
}

/* About Info */
.about-info {
  background: var(--bg-secondary);
  border-radius: 12px;
  overflow: hidden;
}

.about-row {
  display: flex;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid var(--border-primary);
}

.about-row:last-child {
  border-bottom: none;
}

.about-row span:first-child {
  color: var(--text-secondary);
}

.about-row span:last-child {
  color: var(--text-primary);
  font-weight: 500;
}

/* Danger Zone */
.danger-zone h2 {
  color: var(--danger);
}

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0.875rem;
  border-radius: 8px;
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-danger {
  background: var(--danger);
  color: white;
}

.btn-danger:hover {
  opacity: 0.9;
}
</style>
