<template>
  <nav class="bottom-nav safe-area-bottom" aria-label="Main">
    <router-link to="/notes" class="nav-item" :class="{ active: isNotes }">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
        <polyline points="14 2 14 8 20 8"/>
      </svg>
      <span>Notes</span>
    </router-link>
    <router-link to="/drawings" class="nav-item" :class="{ active: isDrawings }">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M12 19l7-7 3 3-7 7-3-3z"/>
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/>
        <path d="M2 2l7.586 7.586"/>
      </svg>
      <span>Drawings</span>
    </router-link>
    <router-link to="/calendar" class="nav-item" :class="{ active: isCalendar }">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="4" width="18" height="18" rx="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
      </svg>
      <span>Calendar</span>
    </router-link>
    <router-link to="/chat" class="nav-item" :class="{ active: isChat }">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <span>AI Chat</span>
    </router-link>
    <router-link to="/settings" class="nav-item" :class="{ active: isSettings }">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="3"/>
        <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
      </svg>
      <span>Settings</span>
    </router-link>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const isNotes = computed(() => route.path.startsWith('/notes'))
const isDrawings = computed(() => route.path.startsWith('/drawings'))
const isCalendar = computed(() => route.path.startsWith('/calendar'))
const isChat = computed(() => route.path.startsWith('/chat'))
const isSettings = computed(() => route.path.startsWith('/settings'))
</script>

<style scoped>
.bottom-nav {
  display: flex;
  align-items: stretch;
  justify-content: space-around;
  background: var(--bg-secondary);
  border-top: 1px solid var(--border-primary);
  padding-top: 0.35rem;
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
}

.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.35rem 0.2rem 0.5rem;
  color: var(--text-muted);
  text-decoration: none;
  font-size: 0.62rem;
  font-weight: 500;
}

.nav-item.active {
  color: var(--accent);
}

.nav-item:hover {
  text-decoration: none;
  color: var(--text-secondary);
}

.nav-item.active:hover {
  color: var(--accent);
}

@media (min-width: 900px) and (min-height: 600px) {
  .bottom-nav {
    display: none;
  }
}
</style>
