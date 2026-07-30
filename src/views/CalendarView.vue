<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import * as api from '@/api'
import { useSettingsStore } from '@/stores/settings'
import type {
  AggregatedCalendarItem,
  CalendarEventData,
  CalendarEventType,
  DailyOverview,
  Recurrence,
} from '@/types'
import { DEFAULT_EVENT_COLORS } from '@/types'
import { markdownToHtml } from '@/utils/chatMarkdown'

const settings = useSettingsStore()

const selectedDate = ref(todayLocal())
const items = ref<AggregatedCalendarItem[]>([])
const overview = ref<DailyOverview | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const showAddMenu = ref(false)
const editorOpen = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)

const form = ref(emptyForm('event'))

const overviewHtml = computed(() => {
  const content = overview.value?.content?.trim()
  if (!content) return ''
  return markdownToHtml(content)
})

const overviewHeading = computed(() => {
  if (selectedDate.value === todayLocal()) return "Today’s overview"
  return `Overview · ${selectedDate.value}`
})

const dayItems = computed(() =>
  items.value
    .filter((i) => i.date === selectedDate.value)
    .sort((a, b) => {
      if (a.all_day !== b.all_day) return a.all_day ? -1 : 1
      return (a.time || '').localeCompare(b.time || '')
    }),
)

const weekDays = computed(() => {
  const base = parseDate(selectedDate.value)
  const day = base.getDay() // 0 Sun
  const mondayOffset = settings.weekStartsOnMonday ? (day === 0 ? -6 : 1 - day) : -day
  const start = new Date(base)
  start.setDate(base.getDate() + mondayOffset)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return formatDate(d)
  })
})

function todayLocal(): string {
  return formatDate(new Date())
}

function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function shiftDay(delta: number) {
  const d = parseDate(selectedDate.value)
  d.setDate(d.getDate() + delta)
  selectedDate.value = formatDate(d)
}

function emptyForm(type: CalendarEventType): CalendarEventData & { event_type: CalendarEventType } {
  const date = selectedDate.value
  return {
    title: '',
    description: '',
    location: '',
    start_date: date,
    end_date: date,
    start_time: '09:00',
    end_time: '10:00',
    all_day: type !== 'event',
    color: DEFAULT_EVENT_COLORS[type],
    recurrence: 'none',
    event_type: type,
  }
}

function kindClass(kind: string): string {
  if (kind === 'vacation') return 'kind-vacation'
  if (kind === 'ooo') return 'kind-ooo'
  if (kind === 'event') return 'kind-event'
  return 'kind-other'
}

function kindLabel(kind: string): string {
  if (kind === 'ooo') return 'OOO'
  return kind.charAt(0).toUpperCase() + kind.slice(1)
}

async function loadDay() {
  loading.value = true
  error.value = null
  try {
    if (!settings.loaded) {
      try {
        await settings.load()
      } catch {
        // continue with defaults
      }
    }
    const [agg, ov] = await Promise.all([
      api.getCalendarAggregate(selectedDate.value, selectedDate.value),
      api.getDailyOverview(selectedDate.value).catch(() => null),
    ])
    items.value = Array.isArray(agg) ? agg : []
    overview.value = ov
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

async function regenerateOverview() {
  try {
    overview.value = await api.regenerateDailyOverview(selectedDate.value)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
}

function openCreate(type: CalendarEventType) {
  showAddMenu.value = false
  editingId.value = null
  form.value = emptyForm(type)
  editorOpen.value = true
}

async function openItem(item: AggregatedCalendarItem) {
  if (!['event', 'vacation', 'ooo'].includes(item.kind)) return
  try {
    const ev = await api.getCalendarEvent(item.id)
    editingId.value = ev.id
    form.value = {
      title: ev.title,
      description: ev.description || '',
      location: ev.location || '',
      start_date: ev.start_date,
      end_date: ev.end_date,
      start_time: ev.start_time || '09:00',
      end_time: ev.end_time || '10:00',
      all_day: ev.all_day,
      color: ev.color || DEFAULT_EVENT_COLORS[ev.event_type],
      recurrence: (ev.recurrence as Recurrence) || 'none',
      recurrence_end_date: ev.recurrence_end_date,
      event_type: ev.event_type,
    }
    editorOpen.value = true
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
}

function onTypeChange() {
  const t = form.value.event_type
  form.value.color = DEFAULT_EVENT_COLORS[t]
  if (t !== 'event') form.value.all_day = true
}

async function saveEvent() {
  saving.value = true
  error.value = null
  try {
    const body: CalendarEventData = {
      title: form.value.title.trim() || (form.value.event_type === 'ooo' ? 'Out of office' : form.value.event_type === 'vacation' ? 'Vacation' : 'Event'),
      description: form.value.description || undefined,
      location: form.value.location || undefined,
      start_date: form.value.start_date,
      end_date: form.value.end_date || form.value.start_date,
      all_day: form.value.all_day,
      color: form.value.color,
      recurrence: form.value.recurrence || 'none',
      recurrence_end_date: form.value.recurrence_end_date || undefined,
      event_type: form.value.event_type,
    }
    if (!body.all_day) {
      body.start_time = form.value.start_time
      body.end_time = form.value.end_time
    }
    if (editingId.value) {
      await api.updateCalendarEvent(editingId.value, body)
    } else {
      await api.createCalendarEvent(body)
    }
    editorOpen.value = false
    await loadDay()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    saving.value = false
  }
}

async function deleteEvent() {
  if (!editingId.value) return
  saving.value = true
  try {
    await api.deleteCalendarEvent(editingId.value)
    editorOpen.value = false
    await loadDay()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    saving.value = false
  }
}

watch(selectedDate, () => {
  void loadDay()
})

onMounted(() => {
  void loadDay()
})
</script>

<template>
  <div class="calendar-view">
    <header class="header safe-area-top">
      <button type="button" class="nav-btn" @click="shiftDay(-1)">‹</button>
      <div class="header-center">
        <h1>{{ selectedDate }}</h1>
        <button type="button" class="today-link" @click="selectedDate = todayLocal()">Today</button>
      </div>
      <button type="button" class="nav-btn" @click="shiftDay(1)">›</button>
    </header>

    <div class="week-strip">
      <button
        v-for="d in weekDays"
        :key="d"
        type="button"
        class="week-day"
        :class="{ active: d === selectedDate, today: d === todayLocal() }"
        @click="selectedDate = d"
      >
        <span class="wd">{{ parseDate(d).toLocaleDateString(undefined, { weekday: 'short' }) }}</span>
        <span class="num">{{ parseDate(d).getDate() }}</span>
      </button>
    </div>

    <section v-if="overview" class="overview-card" :class="{ stale: overview.stale || overview.status !== 'ready' }">
      <div class="overview-head">
        <h2>{{ overviewHeading }}</h2>
        <button type="button" class="text-btn" :disabled="overview.status === 'generating'" @click="regenerateOverview">
          {{ overview.status === 'generating' ? 'Generating…' : 'Refresh' }}
        </button>
      </div>
      <p v-if="overview.status === 'generating'" class="muted">Generating…</p>
      <p v-else-if="overview.error" class="error-text">{{ overview.error }}</p>
      <div
        v-else-if="overviewHtml"
        class="overview-body markdown-body"
        v-html="overviewHtml"
      />
      <p v-else class="overview-body">No overview yet.</p>
      <p v-if="overview.stale" class="muted small">Updating in background…</p>
    </section>

    <div v-if="loading" class="loading-state"><div class="spinner" /><p>Loading…</p></div>
    <div v-else-if="error && !editorOpen" class="error-state">
      <p>{{ error }}</p>
      <button type="button" class="btn btn-secondary" @click="loadDay">Retry</button>
    </div>
    <div v-else-if="!dayItems.length" class="empty-state">
      <h2>Nothing scheduled</h2>
      <p>Add an event, vacation, or out-of-office block</p>
    </div>
    <ul v-else class="agenda">
      <li
        v-for="item in dayItems"
        :key="`${item.kind}-${item.id}-${item.time || ''}`"
        class="agenda-item"
        :class="kindClass(item.kind)"
        @click="openItem(item)"
      >
        <span class="dot" :style="{ background: item.color || '#888' }" />
        <div class="meta">
          <span class="time">{{ item.all_day ? 'All day' : item.time || '—' }}</span>
          <span class="title">{{ item.title }}</span>
          <span class="kind">{{ kindLabel(item.kind) }}</span>
        </div>
      </li>
    </ul>

    <div class="fab-wrap">
      <div v-if="showAddMenu" class="fab-menu">
        <button type="button" @click="openCreate('event')">Event</button>
        <button type="button" @click="openCreate('vacation')">Vacation</button>
        <button type="button" @click="openCreate('ooo')">Out of office</button>
      </div>
      <button type="button" class="fab" @click="showAddMenu = !showAddMenu">+</button>
    </div>

    <div v-if="editorOpen" class="sheet-backdrop" @click.self="editorOpen = false">
      <div class="sheet">
        <header class="sheet-header">
          <h2>{{ editingId ? 'Edit' : 'New' }} {{ form.event_type }}</h2>
          <button type="button" class="text-btn" @click="editorOpen = false">Close</button>
        </header>
        <p v-if="error" class="error-text">{{ error }}</p>
        <label class="field">
          <span>Type</span>
          <select v-model="form.event_type" @change="onTypeChange">
            <option value="event">Event</option>
            <option value="vacation">Vacation</option>
            <option value="ooo">Out of office</option>
          </select>
        </label>
        <label class="field">
          <span>Title</span>
          <input v-model="form.title" type="text" placeholder="Title" />
        </label>
        <label class="field checkbox">
          <input v-model="form.all_day" type="checkbox" />
          <span>All day</span>
        </label>
        <div class="row">
          <label class="field">
            <span>Start date</span>
            <input v-model="form.start_date" type="date" />
          </label>
          <label class="field">
            <span>End date</span>
            <input v-model="form.end_date" type="date" />
          </label>
        </div>
        <div v-if="!form.all_day" class="row">
          <label class="field">
            <span>Start</span>
            <input v-model="form.start_time" type="time" />
          </label>
          <label class="field">
            <span>End</span>
            <input v-model="form.end_time" type="time" />
          </label>
        </div>
        <label class="field">
          <span>Location</span>
          <input v-model="form.location" type="text" />
        </label>
        <label class="field">
          <span>Recurrence</span>
          <select v-model="form.recurrence">
            <option value="none">None</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </label>
        <label class="field">
          <span>Color</span>
          <input v-model="form.color" type="color" />
        </label>
        <div class="sheet-actions">
          <button v-if="editingId" type="button" class="btn danger" :disabled="saving" @click="deleteEvent">Delete</button>
          <button type="button" class="btn primary" :disabled="saving" @click="saveEvent">
            {{ saving ? 'Saving…' : 'Save' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar-view {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: var(--bg-primary);
  padding-bottom: 5rem;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--border-primary);
}
.header-center {
  text-align: center;
}
.header h1 {
  margin: 0;
  font-size: 1.1rem;
}
.today-link {
  border: none;
  background: none;
  color: var(--accent);
  font-size: 0.75rem;
  cursor: pointer;
}
.nav-btn {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  border: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  color: var(--text-primary);
  font-size: 1.4rem;
  cursor: pointer;
}
.week-strip {
  display: flex;
  gap: 0.25rem;
  padding: 0.5rem 0.5rem 0.75rem;
  overflow-x: auto;
}
.week-day {
  flex: 1;
  min-width: 2.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.4rem 0.2rem;
  border: none;
  border-radius: 0.75rem;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
}
.week-day.active {
  background: var(--accent);
  color: #fff;
}
.week-day.today:not(.active) .num {
  color: var(--accent);
  font-weight: 700;
}
.wd { font-size: 0.65rem; text-transform: uppercase; }
.num { font-size: 0.95rem; font-weight: 600; }
.overview-card {
  margin: 0 1rem 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 0.85rem;
  background: var(--bg-secondary);
  border: 1px solid var(--border-primary);
}
.overview-card.stale { border-color: var(--accent); }
.overview-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.4rem;
}
.overview-head h2 { margin: 0; font-size: 0.95rem; }
.overview-body {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--text-primary);
  max-height: 10rem;
  overflow: auto;
}

.overview-body.markdown-body :deep(p) {
  margin: 0 0 0.45rem;
}

.overview-body.markdown-body :deep(p:last-child) {
  margin-bottom: 0;
}

.overview-body.markdown-body :deep(ul),
.overview-body.markdown-body :deep(ol) {
  margin: 0 0 0.45rem;
  padding-left: 1.2rem;
}

.overview-body.markdown-body :deep(li) {
  margin: 0.15rem 0;
}

.overview-body.markdown-body :deep(h1),
.overview-body.markdown-body :deep(h2),
.overview-body.markdown-body :deep(h3),
.overview-body.markdown-body :deep(h4) {
  margin: 0.35rem 0 0.3rem;
  font-size: 0.9rem;
  font-weight: 650;
}

.overview-body.markdown-body :deep(strong) {
  font-weight: 650;
}

.overview-body.markdown-body :deep(code) {
  font-size: 0.8em;
  padding: 0.05rem 0.25rem;
  border-radius: 4px;
  background: var(--bg-primary);
}
.muted { color: var(--text-muted); margin: 0; }
.small { font-size: 0.75rem; margin-top: 0.35rem; }
.error-text { color: #ef4444; font-size: 0.85rem; }
.text-btn {
  border: none;
  background: none;
  color: var(--accent);
  cursor: pointer;
  font-size: 0.8rem;
}
.agenda {
  list-style: none;
  margin: 0;
  padding: 0 1rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.agenda-item {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem;
  border-radius: 0.75rem;
  background: var(--bg-secondary);
  border-left: 3px solid transparent;
  cursor: pointer;
}
.agenda-item.kind-vacation { border-left-color: #22c55e; background: color-mix(in srgb, #22c55e 12%, var(--bg-secondary)); }
.agenda-item.kind-ooo { border-left-color: #f59e0b; background: color-mix(in srgb, #f59e0b 12%, var(--bg-secondary)); }
.agenda-item.kind-event { border-left-color: #3b82f6; }
.dot {
  width: 0.65rem;
  height: 0.65rem;
  border-radius: 50%;
  margin-top: 0.35rem;
  flex-shrink: 0;
}
.meta { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
.time { font-size: 0.75rem; color: var(--text-muted); }
.title { font-weight: 600; color: var(--text-primary); }
.kind { font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); }
.empty-state, .loading-state, .error-state {
  padding: 2rem 1.5rem;
  text-align: center;
  color: var(--text-muted);
}
.spinner {
  width: 1.5rem;
  height: 1.5rem;
  border: 2px solid var(--border-primary);
  border-top-color: var(--accent);
  border-radius: 50%;
  margin: 0 auto 0.75rem;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.fab-wrap {
  position: fixed;
  right: 1rem;
  bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px));
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
}
.fab-menu {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  background: var(--bg-secondary);
  border: 1px solid var(--border-primary);
  border-radius: 0.75rem;
  padding: 0.35rem;
  box-shadow: 0 8px 24px rgba(0,0,0,0.25);
}
.fab-menu button {
  border: none;
  background: transparent;
  color: var(--text-primary);
  padding: 0.55rem 0.9rem;
  text-align: left;
  border-radius: 0.5rem;
  cursor: pointer;
}
.fab-menu button:hover { background: var(--bg-primary); }
.fab {
  width: 3.25rem;
  height: 3.25rem;
  border-radius: 50%;
  border: none;
  background: var(--accent);
  color: #fff;
  font-size: 1.6rem;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(0,0,0,0.3);
}
.sheet-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  z-index: 80;
  display: flex;
  align-items: flex-end;
}
.sheet {
  width: 100%;
  max-height: 90vh;
  overflow: auto;
  background: var(--bg-primary);
  border-radius: 1rem 1rem 0 0;
  padding: 1rem 1rem calc(1rem + env(safe-area-inset-bottom, 0px));
}
.sheet-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}
.sheet-header h2 { margin: 0; font-size: 1.1rem; text-transform: capitalize; }
.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 0.75rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}
.field input, .field select {
  border: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  color: var(--text-primary);
  border-radius: 0.5rem;
  padding: 0.55rem 0.65rem;
  font-size: 0.95rem;
}
.field.checkbox {
  flex-direction: row;
  align-items: center;
  gap: 0.5rem;
  color: var(--text-primary);
}
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
.sheet-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
.btn {
  border: none;
  border-radius: 0.55rem;
  padding: 0.6rem 1rem;
  cursor: pointer;
  font-weight: 600;
}
.btn.primary { background: var(--accent); color: #fff; }
.btn.danger { background: #ef4444; color: #fff; margin-right: auto; }
.btn-secondary {
  border: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  color: var(--text-primary);
  border-radius: 0.5rem;
  padding: 0.5rem 0.9rem;
  cursor: pointer;
}
@media (min-width: 900px) and (min-height: 600px) {
  .fab-wrap { bottom: 1.5rem; }
}
</style>
