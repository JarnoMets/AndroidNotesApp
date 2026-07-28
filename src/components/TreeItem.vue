<template>
  <div class="tree-item" :class="{ folder: item.type === 'folder' }">
    <!-- Item Row -->
    <div 
      class="item-row"
      :class="{ important: item.isImportant, selected: selectedId === item.id }"
      @click="handleClick"
      @contextmenu.prevent="showContextMenu"
    >
      <!-- Folder Toggle -->
      <button 
        v-if="item.type === 'folder'" 
        class="toggle-btn"
        @click.stop="$emit('toggle-folder', item.id)"
      >
        <svg 
          width="16" 
          height="16" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          stroke-width="2"
          :class="{ expanded: item.isExpanded }"
        >
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </button>
      <span v-else class="spacer"></span>

      <!-- Icon -->
      <span class="item-icon">
        <svg v-if="item.type === 'folder'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
        </svg>
        <svg v-else-if="item.type === 'drawing'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 19l7-7 3 3-7 7-3-3z"/>
          <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/>
        </svg>
        <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
          <polyline points="14 2 14 8 20 8"/>
        </svg>
      </span>

      <!-- Name -->
      <span class="item-name">{{ item.name }}</span>

      <!-- Important Badge -->
      <span v-if="item.isImportant" class="important-badge">⭐</span>

      <!-- Actions Menu Button -->
      <button class="actions-btn" @click.stop="showActionsMenu = !showActionsMenu">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5" r="2"/>
          <circle cx="12" cy="12" r="2"/>
          <circle cx="12" cy="19" r="2"/>
        </svg>
      </button>
    </div>

    <!-- Actions Menu -->
    <div v-if="showActionsMenu" class="actions-menu" @click.stop>
      <button v-if="item.type === 'folder'" @click="handleCreateNote">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
          <line x1="12" y1="11" x2="12" y2="17"/>
          <line x1="9" y1="14" x2="15" y2="14"/>
        </svg>
        New {{ leafLabel }}
      </button>
      <button v-else-if="item.type === 'note'" @click="handleCreateNoteInFolder">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
          <line x1="12" y1="11" x2="12" y2="17"/>
          <line x1="9" y1="14" x2="15" y2="14"/>
        </svg>
        New note here
      </button>
      <button v-if="item.type === 'folder'" @click="handleCreateFolder">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
          <line x1="12" y1="11" x2="12" y2="17"/>
          <line x1="9" y1="14" x2="15" y2="14"/>
        </svg>
        New Folder
      </button>
      <button @click="handleRename">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
        </svg>
        Rename
      </button>
      <div class="menu-divider"></div>
      <button class="danger" @click="handleDelete">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        </svg>
        Delete
      </button>
    </div>

    <!-- Children (for folders) -->
    <div v-if="item.type === 'folder' && item.isExpanded && item.children?.length" class="children">
      <TreeItem
        v-for="child in item.children"
        :key="child.id"
        :item="child"
        :leaf-label="leafLabel"
        :selected-id="selectedId"
        @select="$emit('select', $event)"
        @toggle-folder="$emit('toggle-folder', $event)"
        @create-note="$emit('create-note', $event)"
        @create-folder="$emit('create-folder', $event)"
        @rename="$emit('rename', $event)"
        @delete="$emit('delete', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import type { TreeItem as TreeItemType } from '@/types'

const props = withDefaults(defineProps<{
  item: TreeItemType
  leafLabel?: string
  selectedId?: string | null
}>(), {
  leafLabel: 'Note',
  selectedId: null,
})

const emit = defineEmits<{
  select: [item: TreeItemType]
  'toggle-folder': [id: string]
  'create-note': [parentId: string | null]
  'create-folder': [parentId: string | null]
  rename: [item: TreeItemType]
  delete: [item: TreeItemType]
}>()

const showActionsMenu = ref(false)

function handleClick() {
  if (props.item.type === 'note' || props.item.type === 'drawing') {
    emit('select', props.item)
  } else {
    emit('toggle-folder', props.item.id)
  }
}

function showContextMenu() {
  showActionsMenu.value = true
}

function handleCreateNote() {
  showActionsMenu.value = false
  emit('create-note', props.item.id)
}

function handleCreateNoteInFolder() {
  showActionsMenu.value = false
  emit('create-note', props.item.parentId)
}

function handleCreateFolder() {
  showActionsMenu.value = false
  emit('create-folder', props.item.id)
}

function handleRename() {
  showActionsMenu.value = false
  emit('rename', props.item)
}

function handleDelete() {
  showActionsMenu.value = false
  emit('delete', props.item)
}

function closeMenu(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (!target.closest('.actions-menu') && !target.closest('.actions-btn')) {
    showActionsMenu.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', closeMenu)
})

onUnmounted(() => {
  document.removeEventListener('click', closeMenu)
})
</script>

<style scoped>
.tree-item {
  position: relative;
}

.item-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 0.5rem;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}

.item-row:hover {
  background: var(--bg-hover);
}

.item-row.selected {
  background: var(--accent-light);
}

.item-row.important {
  background: rgba(245, 158, 11, 0.1);
}

.toggle-btn {
  background: transparent;
  border: none;
  padding: 0.25rem;
  cursor: pointer;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.toggle-btn:hover {
  background: var(--bg-tertiary);
}

.toggle-btn svg {
  transition: transform 0.2s;
}

.toggle-btn svg.expanded {
  transform: rotate(90deg);
}

.spacer {
  width: 24px;
}

.item-icon {
  color: var(--text-muted);
  display: flex;
  align-items: center;
}

.item-name {
  flex: 1;
  font-size: 0.9rem;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.important-badge {
  font-size: 0.75rem;
}

.actions-btn {
  background: transparent;
  border: none;
  padding: 0.25rem;
  cursor: pointer;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  /* Always visible on touch devices */
  opacity: 1;
  transition: opacity 0.15s;
}

/* Only hide on desktop with hover capability */
@media (hover: hover) and (pointer: fine) {
  .actions-btn {
    opacity: 0;
  }

  .item-row:hover .actions-btn {
    opacity: 1;
  }
}

.actions-btn:hover {
  background: var(--bg-tertiary);
}

.actions-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 0.25rem;
  background: var(--bg-tertiary);
  border: 1px solid var(--border-primary);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  min-width: 160px;
  overflow: hidden;
  z-index: 100;
}

.actions-menu button {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.75rem 1rem;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 0.85rem;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s;
}

.actions-menu button:hover {
  background: var(--bg-hover);
}

.actions-menu button.danger {
  color: var(--danger);
}

.menu-divider {
  height: 1px;
  background: var(--border-primary);
  margin: 0.25rem 0;
}

.children {
  padding-left: 1rem;
}
</style>
