<template>
  <div class="settings-view">
    <header class="header safe-area-top">
      <div class="header-spacer"></div>
      <h1>Settings</h1>
      <div class="header-spacer"></div>
    </header>

    <div class="settings-content">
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

      <section class="settings-section">
        <h2>Calendar</h2>
        <p v-if="settingsError" class="setting-error">{{ settingsError }}</p>
        <div class="setting-item">
          <label>Timezone</label>
          <input
            v-model="timezoneForm"
            type="text"
            placeholder="Europe/Amsterdam"
            @change="saveTimezone"
          />
          <p class="setting-description">IANA timezone for overview and briefing (default Europe/Amsterdam).</p>
        </div>
        <label class="setting-item checkbox">
          <input type="checkbox" :checked="weekStartsOnMonday" @change="toggleWeekStart" />
          <span>Week starts on Monday</span>
        </label>

        <h3 class="subhead">Working hours</h3>
        <label class="setting-item checkbox">
          <input type="checkbox" :checked="workingHoursForm.enabled" @change="toggleWorkingHours" />
          <span>Enable working-hours shading</span>
        </label>
        <div class="setting-row" :class="{ disabled: !workingHoursForm.enabled }">
          <div class="setting-item">
            <label>Start</label>
            <input v-model="workingHoursForm.start" type="time" :disabled="!workingHoursForm.enabled" @change="saveWorkingHours" />
          </div>
          <div class="setting-item">
            <label>End</label>
            <input v-model="workingHoursForm.end" type="time" :disabled="!workingHoursForm.enabled" @change="saveWorkingHours" />
          </div>
        </div>
        <div class="weekday-checks" :class="{ disabled: !workingHoursForm.enabled }">
          <label v-for="day in weekdayOptions" :key="day.value" class="weekday-check">
            <input
              type="checkbox"
              :checked="workingHoursForm.days.includes(day.value)"
              :disabled="!workingHoursForm.enabled"
              @change="toggleWorkingDay(day.value)"
            />
            <span>{{ day.label }}</span>
          </label>
        </div>

        <h3 class="subhead">Daily briefing</h3>
        <label class="setting-item checkbox">
          <input type="checkbox" :checked="briefingForm.enabled" @change="toggleBriefing" />
          <span>Local notification with today’s overview</span>
        </label>
        <div class="setting-item" :class="{ disabled: !briefingForm.enabled }">
          <label>Time</label>
          <input
            v-model="briefingForm.time"
            type="time"
            :disabled="!briefingForm.enabled"
            @change="saveBriefing"
          />
          <p class="setting-description">
            Scheduled on this device in your timezone. Tap opens a new AI chat with today’s context.
          </p>
        </div>
        <p v-if="notifStatus" class="setting-description">{{ notifStatus }}</p>
      </section>

      <section class="settings-section">
        <h2>About</h2>
        <div class="about-info">
          <div class="about-row">
            <span>Version</span>
            <span>0.2.0</span>
          </div>
          <div class="about-row">
            <span>Built with</span>
            <span>Tauri + Vue</span>
          </div>
        </div>
      </section>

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
import { reactive, ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useSettingsStore } from '@/stores/settings'
import * as api from '@/api'
import { syncDailyBriefingNotification } from '@/composables/useDailyBriefing'

const router = useRouter()
const authStore = useAuthStore()
const settingsStore = useSettingsStore()

const apiUrl = ref('')
const timezoneForm = ref('Europe/Amsterdam')
const weekStartsOnMonday = ref(true)
const settingsError = ref<string | null>(null)
const notifStatus = ref('')

const workingHoursForm = reactive({
  enabled: false,
  start: '09:00',
  end: '17:00',
  days: [1, 2, 3, 4, 5] as number[],
})

const briefingForm = reactive({
  enabled: false,
  time: '08:00',
})

const weekdayOptions = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
]

watch(
  () => settingsStore.timezone,
  (tz) => {
    if (tz) timezoneForm.value = tz
  },
  { immediate: true },
)

watch(
  () => settingsStore.weekStartsOnMonday,
  (v) => {
    weekStartsOnMonday.value = v
  },
  { immediate: true },
)

watch(
  () => settingsStore.workingHours,
  (wh) => {
    workingHoursForm.enabled = wh.enabled
    workingHoursForm.start = wh.start
    workingHoursForm.end = wh.end
    workingHoursForm.days = [...wh.days]
  },
  { immediate: true, deep: true },
)

watch(
  () => settingsStore.dailyBriefing,
  (db) => {
    briefingForm.enabled = db.enabled
    briefingForm.time = db.time
  },
  { immediate: true, deep: true },
)

async function loadSettings() {
  try {
    apiUrl.value = await api.getApiUrl()
  } catch (e) {
    console.error('Failed to load API URL:', e)
  }
  try {
    await settingsStore.load()
    settingsError.value = null
  } catch (e) {
    settingsError.value = e instanceof Error ? e.message : String(e)
  }
}

async function saveApiUrl() {
  try {
    await api.setApiUrl(apiUrl.value)
  } catch (e) {
    console.error('Failed to save API URL:', e)
  }
}

async function saveTimezone() {
  try {
    await settingsStore.setTimezone(timezoneForm.value)
    await syncDailyBriefingNotification()
  } catch (e) {
    settingsError.value = e instanceof Error ? e.message : String(e)
  }
}

async function toggleWeekStart() {
  try {
    await settingsStore.setWeekStartsOnMonday(!weekStartsOnMonday.value)
  } catch (e) {
    settingsError.value = e instanceof Error ? e.message : String(e)
  }
}

async function saveWorkingHours() {
  try {
    await settingsStore.setWorkingHours({
      enabled: workingHoursForm.enabled,
      start: workingHoursForm.start,
      end: workingHoursForm.end,
      days: [...workingHoursForm.days].sort((a, b) => a - b),
    })
  } catch (e) {
    settingsError.value = e instanceof Error ? e.message : String(e)
  }
}

async function toggleWorkingHours() {
  workingHoursForm.enabled = !workingHoursForm.enabled
  await saveWorkingHours()
}

async function toggleWorkingDay(day: number) {
  const idx = workingHoursForm.days.indexOf(day)
  if (idx >= 0) workingHoursForm.days.splice(idx, 1)
  else workingHoursForm.days.push(day)
  await saveWorkingHours()
}

async function saveBriefing() {
  try {
    await settingsStore.setDailyBriefing({
      enabled: briefingForm.enabled,
      time: briefingForm.time,
    })
    notifStatus.value = await syncDailyBriefingNotification()
  } catch (e) {
    settingsError.value = e instanceof Error ? e.message : String(e)
  }
}

async function toggleBriefing() {
  briefingForm.enabled = !briefingForm.enabled
  await saveBriefing()
}

async function handleLogout() {
  const { cancelDailyBriefingNotification } = await import('@/composables/useDailyBriefing')
  await cancelDailyBriefingNotification()
  settingsStore.reset()
  authStore.logout()
  router.push('/login')
}

onMounted(() => {
  void loadSettings()
})
</script>

<style scoped>
.settings-view {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: var(--bg-primary);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--border-primary);
}

.header h1 {
  margin: 0;
  font-size: 1.15rem;
}

.header-spacer {
  width: 2rem;
}

.settings-content {
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding-bottom: 5rem;
}

.settings-section h2 {
  margin: 0 0 0.75rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}

.subhead {
  margin: 1rem 0 0.5rem;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.user-card {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.75rem;
  background: var(--bg-secondary);
  border-radius: 0.75rem;
}

.user-avatar {
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name { font-weight: 600; }
.user-email { font-size: 0.85rem; color: var(--text-muted); }

.setting-item {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.75rem;
}

.setting-item label {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.setting-item input[type="text"],
.setting-item input[type="url"],
.setting-item input[type="time"] {
  border: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  color: var(--text-primary);
  border-radius: 0.5rem;
  padding: 0.55rem 0.65rem;
  font-size: 0.95rem;
}

.setting-item.checkbox {
  flex-direction: row;
  align-items: center;
  gap: 0.55rem;
  color: var(--text-primary);
  margin-bottom: 0.5rem;
}

.setting-item.checkbox span {
  font-size: 0.9rem;
}

.setting-description {
  margin: 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.setting-error {
  color: #ef4444;
  font-size: 0.85rem;
  margin: 0 0 0.5rem;
}

.setting-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.disabled {
  opacity: 0.5;
  pointer-events: none;
}

.weekday-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 0.5rem;
}

.weekday-check {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.8rem;
  color: var(--text-secondary);
}

.about-info {
  background: var(--bg-secondary);
  border-radius: 0.75rem;
  padding: 0.25rem 0.75rem;
}

.about-row {
  display: flex;
  justify-content: space-between;
  padding: 0.65rem 0;
  border-bottom: 1px solid var(--border-primary);
  font-size: 0.9rem;
}

.about-row:last-child { border-bottom: none; }

.danger-zone .btn-danger {
  width: 100%;
  border: none;
  background: #ef4444;
  color: #fff;
  border-radius: 0.65rem;
  padding: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}
</style>
