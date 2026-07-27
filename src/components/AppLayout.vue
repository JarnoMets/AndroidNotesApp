<template>
  <div class="app-layout" :class="{ tablet: isTablet, 'phone-landscape': isPhoneLandscape, 'fill-shell': fillHeight }">
    <aside v-if="isTablet" class="side-nav">
      <div class="brand">Notes</div>
      <router-link to="/notes" class="side-link" :class="{ active: isNotes }">Notes</router-link>
      <router-link to="/drawings" class="side-link" :class="{ active: isDrawings }">Drawings</router-link>
      <router-link to="/settings" class="side-link" :class="{ active: isSettings }">Settings</router-link>
    </aside>

    <nav v-else-if="isPhoneLandscape && !hideChrome" class="top-nav" aria-label="Main">
      <router-link to="/notes" class="top-link" :class="{ active: isNotes }">Notes</router-link>
      <router-link to="/drawings" class="top-link" :class="{ active: isDrawings }">Drawings</router-link>
      <router-link to="/settings" class="top-link" :class="{ active: isSettings }">Settings</router-link>
    </nav>

    <div class="app-main">
      <div class="app-content" :class="{ 'with-bottom-nav': showBottomNav }">
        <router-view />
      </div>
      <BottomNav v-if="showBottomNav" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import BottomNav from '@/components/BottomNav.vue'
import { useIsPhoneLandscape, useIsTablet } from '@/composables/useMediaQuery'
import { subscribeToRealtimeEvents, type RealtimeEvent } from '@/composables/useRealtimeEvents'
import { useNotesStore } from '@/stores/notes'
import { useDrawingsStore } from '@/stores/drawings'

const route = useRoute()
const isTablet = useIsTablet()
const isPhoneLandscape = useIsPhoneLandscape()
const notesStore = useNotesStore()
const drawingsStore = useDrawingsStore()

const isNotes = computed(() => route.path.startsWith('/notes'))
const isDrawings = computed(() => route.path.startsWith('/drawings'))
const isSettings = computed(() => route.path.startsWith('/settings'))

const hideChrome = computed(() => {
  const name = route.name
  return name === 'note' || name === 'drawing'
})

const showBottomNav = computed(() => {
  if (isTablet.value || isPhoneLandscape.value) return false
  return !hideChrome.value
})

/** Editors need a fixed-height flex shell; list pages scroll with the document. */
const fillHeight = computed(() => hideChrome.value || isTablet.value)

let unsubscribeRealtime: (() => void) | null = null
let notesTreeTimer: ReturnType<typeof setTimeout> | null = null
let drawingsTreeTimer: ReturnType<typeof setTimeout> | null = null

function scheduleNotesTreeRefresh() {
  if (notesTreeTimer) clearTimeout(notesTreeTimer)
  notesTreeTimer = setTimeout(() => {
    notesTreeTimer = null
    void notesStore.fetchTree()
  }, 400)
}

function scheduleDrawingsTreeRefresh() {
  if (drawingsTreeTimer) clearTimeout(drawingsTreeTimer)
  drawingsTreeTimer = setTimeout(() => {
    drawingsTreeTimer = null
    void drawingsStore.fetchTree()
  }, 400)
}

function handleRealtimeEvent(event: RealtimeEvent) {
  if (event.topic === 'system' && event.action === 'resync_required') {
    scheduleNotesTreeRefresh()
    scheduleDrawingsTreeRefresh()
    return
  }
  if (event.topic === 'note' || event.topic === 'folder') {
    scheduleNotesTreeRefresh()
    return
  }
  // Stroke autosaves are noisy — don't thrash the list for them.
  if (event.topic === 'drawing' && event.action === 'strokes_updated') {
    return
  }
  if (event.topic === 'drawing' || event.topic === 'drawing_folder') {
    scheduleDrawingsTreeRefresh()
  }
}

onMounted(() => {
  unsubscribeRealtime = subscribeToRealtimeEvents(handleRealtimeEvent)
})

onUnmounted(() => {
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  if (notesTreeTimer) clearTimeout(notesTreeTimer)
  if (drawingsTreeTimer) clearTimeout(drawingsTreeTimer)
})
</script>

<style scoped>
/* Phone lists: grow with content so the document can scroll. */
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: var(--bg-primary);
}

.app-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.app-content {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
}

.app-content.with-bottom-nav {
  padding-bottom: 64px;
}

/* Editors / tablet: lock to viewport height and scroll internally. */
.app-layout.fill-shell {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.app-layout.fill-shell .app-main,
.app-layout.fill-shell .app-content {
  min-height: 0;
  flex: 1;
  overflow: hidden;
}

.app-layout.tablet {
  flex-direction: row;
}

.side-nav {
  width: 200px;
  flex-shrink: 0;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-primary);
  padding: 1.25rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  overflow-y: auto;
}

.brand {
  font-size: 1.25rem;
  font-weight: 700;
  padding: 0.5rem 0.75rem 1.25rem;
  color: var(--text-primary);
}

.side-link {
  padding: 0.7rem 0.85rem;
  border-radius: 10px;
  color: var(--text-secondary);
  text-decoration: none;
  font-weight: 500;
}

.side-link:hover {
  background: var(--bg-hover);
  text-decoration: none;
  color: var(--text-primary);
}

.side-link.active {
  background: var(--accent-light);
  color: var(--accent);
}

.top-nav {
  display: flex;
  flex-shrink: 0;
  gap: 0.25rem;
  padding: 0.35rem 0.5rem;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-primary);
}

.top-link {
  flex: 1;
  text-align: center;
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  color: var(--text-muted);
  text-decoration: none;
  font-weight: 600;
  font-size: 0.875rem;
}

.top-link:hover {
  text-decoration: none;
  color: var(--text-secondary);
  background: var(--bg-hover);
}

.top-link.active {
  color: var(--accent);
  background: var(--accent-light);
}
</style>
