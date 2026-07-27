<template>
  <div class="notes-shell" :class="{ 'is-tablet': isTablet, 'has-detail': !!selectedId && isTablet }">
    <div class="list-pane">
  <div class="notes-list-view">
    <!-- Header -->
    <header class="header safe-area-top">
      <div class="header-left">
        <h1>Notes</h1>
      </div>
      <div class="header-right">
        <button class="icon-btn" @click="showMenu = !showMenu">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="2"/>
            <circle cx="12" cy="12" r="2"/>
            <circle cx="12" cy="19" r="2"/>
          </svg>
        </button>
        <div v-if="showMenu" class="dropdown-menu" @click.stop>
          <button @click="router.push('/settings')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"/>
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
            </svg>
            Settings
          </button>
          <button @click="handleLogout" class="danger">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Sign out
          </button>
        </div>
      </div>
    </header>

    <!-- Search Bar -->
    <div class="search-bar">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="8"/>
        <line x1="21" y1="21" x2="16.65" y2="16.65"/>
      </svg>
      <input
        v-model="searchQuery"
        type="text"
        placeholder="Search notes..."
      />
    </div>

    <!-- Loading State -->
    <div v-if="notesStore.loading && !notesStore.tree.length" class="loading-state">
      <div class="spinner"></div>
      <p>Loading notes...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="notesStore.error" class="error-state">
      <p>{{ notesStore.error }}</p>
      <button @click="notesStore.fetchTree()" class="btn btn-secondary">
        Try again
      </button>
    </div>

    <!-- Empty State -->
    <div v-else-if="!notesStore.tree.length" class="empty-state">
      <div class="empty-icon">📝</div>
      <h2>No notes yet</h2>
      <p>Create your first note to get started</p>
    </div>

    <!-- Notes Tree -->
    <div v-else class="notes-tree">
      <TreeItem
        v-for="item in filteredTree"
        :key="item.id"
        :item="item"
        :selected-id="selectedId"
        @select="handleSelect"
        @toggle-folder="notesStore.toggleFolder"
        @create-note="handleCreateNote"
        @create-folder="handleCreateFolder"
        @rename="handleRename"
        @delete="handleDelete"
      />
    </div>

    <!-- FAB (Floating Action Button) -->
    <button class="fab" @click="showCreateMenu = true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </button>

    <!-- Create Menu Modal -->
    <div v-if="showCreateMenu" class="modal-overlay" @click="showCreateMenu = false">
      <div class="create-menu" @click.stop>
        <button @click="handleCreateNote(null)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
          New Note
        </button>
        <button @click="handleCreateFolder(null)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            <line x1="12" y1="11" x2="12" y2="17"/>
            <line x1="9" y1="14" x2="15" y2="14"/>
          </svg>
          New Folder
        </button>
      </div>
    </div>

    <!-- Input Modal -->
    <div v-if="inputModal.visible" class="modal-overlay" @click="inputModal.visible = false">
      <div class="input-modal" @click.stop>
        <h3>{{ inputModal.title }}</h3>
        <input
          ref="inputRef"
          v-model="inputModal.value"
          type="text"
          :placeholder="inputModal.placeholder"
          @keydown.enter="submitInput"
          @keydown.escape="inputModal.visible = false"
        />
        <div class="modal-actions">
          <button class="btn btn-secondary" @click="inputModal.visible = false">Cancel</button>
          <button class="btn btn-primary" @click="submitInput">{{ inputModal.confirmText }}</button>
        </div>
      </div>
    </div>

    <!-- Confirm Delete Modal -->
    <div v-if="deleteModal.visible" class="modal-overlay" @click="deleteModal.visible = false">
      <div class="confirm-modal" @click.stop>
        <h3>Delete {{ deleteModal.type }}?</h3>
        <p>{{ deleteModal.message }}</p>
        <div class="modal-actions">
          <button class="btn btn-secondary" @click="deleteModal.visible = false">Cancel</button>
          <button class="btn btn-danger" @click="confirmDelete">Delete</button>
        </div>
      </div>
    </div>
  </div>
    </div>

    <div v-if="isTablet" class="detail-pane">
      <NoteEditorView v-if="selectedId" :key="selectedId" embedded />
      <div v-else class="detail-empty">
        <p>Select a note or create a new one</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useNotesStore } from '@/stores/notes'
import TreeItem from '@/components/TreeItem.vue'
import NoteEditorView from '@/views/NoteEditorView.vue'
import type { TreeItem as TreeItemType } from '@/types'
import { useIsTablet } from '@/composables/useMediaQuery'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const notesStore = useNotesStore()
const isTablet = useIsTablet()

const selectedId = computed(() => {
  const id = route.params.id
  return typeof id === 'string' ? id : null
})

const showMenu = ref(false)
const showCreateMenu = ref(false)
const searchQuery = ref('')
const inputRef = ref<HTMLInputElement | null>(null)

const inputModal = ref({
  visible: false,
  title: '',
  placeholder: '',
  value: '',
  confirmText: 'Create',
  action: '' as 'create-note' | 'create-folder' | 'rename-note' | 'rename-folder',
  targetId: null as string | null,
})

const deleteModal = ref({
  visible: false,
  type: '' as 'note' | 'folder',
  message: '',
  targetId: '',
})

// Filter tree based on search query
const filteredTree = computed(() => {
  if (!searchQuery.value.trim()) {
    return notesStore.tree
  }

  const query = searchQuery.value.toLowerCase()
  
  const filterItems = (items: TreeItemType[]): TreeItemType[] => {
    return items.reduce((acc: TreeItemType[], item) => {
      if (item.type === 'folder') {
        const filteredChildren = filterItems(item.children || [])
        if (filteredChildren.length > 0 || item.name.toLowerCase().includes(query)) {
          acc.push({
            ...item,
            children: filteredChildren,
            isExpanded: true, // Auto-expand matching folders
          })
        }
      } else if (item.name.toLowerCase().includes(query)) {
        acc.push(item)
      }
      return acc
    }, [])
  }

  return filterItems(notesStore.tree)
})

// Event handlers
function handleSelect(item: TreeItemType) {
  if (item.type === 'note') {
    router.push(`/notes/${item.id}`)
  }
}

async function handleCreateNote(parentId: string | null) {
  showCreateMenu.value = false
  inputModal.value = {
    visible: true,
    title: 'New Note',
    placeholder: 'Note title',
    value: '',
    confirmText: 'Create',
    action: 'create-note',
    targetId: parentId,
  }
  await nextTick()
  inputRef.value?.focus()
}

async function handleCreateFolder(parentId: string | null) {
  showCreateMenu.value = false
  inputModal.value = {
    visible: true,
    title: 'New Folder',
    placeholder: 'Folder name',
    value: '',
    confirmText: 'Create',
    action: 'create-folder',
    targetId: parentId,
  }
  await nextTick()
  inputRef.value?.focus()
}

async function handleRename(item: TreeItemType) {
  inputModal.value = {
    visible: true,
    title: `Rename ${item.type}`,
    placeholder: item.type === 'note' ? 'Note title' : 'Folder name',
    value: item.name,
    confirmText: 'Rename',
    action: item.type === 'note' ? 'rename-note' : 'rename-folder',
    targetId: item.id,
  }
  await nextTick()
  inputRef.value?.focus()
  inputRef.value?.select()
}

function handleDelete(item: TreeItemType) {
  deleteModal.value = {
    visible: true,
    type: item.type === 'folder' ? 'folder' : 'note',
    message: item.type === 'folder'
      ? `"${item.name}" and all its contents will be permanently deleted.`
      : `"${item.name}" will be permanently deleted.`,
    targetId: item.id,
  }
}

async function submitInput() {
  if (!inputModal.value.value.trim()) return

  const { action, targetId, value } = inputModal.value
  inputModal.value.visible = false

  switch (action) {
    case 'create-note':
      const note = await notesStore.createNote(value.trim(), targetId)
      if (note) {
        router.push(`/notes/${note.id}`)
      }
      break
    case 'create-folder':
      await notesStore.createFolder(value.trim(), targetId)
      break
    case 'rename-note':
      if (targetId) await notesStore.updateNote(targetId, { title: value.trim() })
      break
    case 'rename-folder':
      if (targetId) await notesStore.updateFolder(targetId, { name: value.trim() })
      break
  }
}

async function confirmDelete() {
  const { type, targetId } = deleteModal.value
  deleteModal.value.visible = false

  if (type === 'note') {
    await notesStore.deleteNote(targetId)
  } else {
    await notesStore.deleteFolder(targetId)
  }
}

function handleLogout() {
  showMenu.value = false
  authStore.logout()
  router.push('/login')
}

// Close menu when clicking outside
function handleClickOutside(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (!target.closest('.header-right')) {
    showMenu.value = false
  }
}

onMounted(() => {
  console.log('NotesListView mounted, fetching tree...')
  notesStore.fetchTree().then(() => {
    console.log('Tree fetched:', {
      folders: notesStore.folders.length,
      notes: notesStore.notes.length,
      tree: notesStore.tree.length
    })
  })
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<style scoped>
.notes-list-view {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: var(--bg-primary);
  padding-bottom: 80px;
  position: relative;
}

.notes-shell {
  display: flex;
  flex: 1;
  min-height: 0;
  height: 100%;
}

.list-pane {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.detail-pane {
  display: none;
  flex: 1.4;
  min-width: 0;
  border-left: 1px solid var(--border-primary);
}

.detail-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  padding: 2rem;
}

/* Header */
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  padding-top: 1rem;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-primary);
  position: sticky;
  top: 0;
  z-index: 10;
}

.header h1 {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
}

.header-right {
  position: relative;
}

.icon-btn {
  background: transparent;
  border: none;
  padding: 0.5rem;
  cursor: pointer;
  color: var(--text-secondary);
  border-radius: 8px;
  transition: background 0.2s;
}

.icon-btn:hover {
  background: var(--bg-hover);
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 0.5rem;
  background: var(--bg-tertiary);
  border: 1px solid var(--border-primary);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  min-width: 180px;
  overflow: hidden;
  z-index: 100;
}

.dropdown-menu button {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.875rem 1rem;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 0.9rem;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s;
}

.dropdown-menu button:hover {
  background: var(--bg-hover);
}

.dropdown-menu button.danger {
  color: var(--danger);
}

/* Search Bar */
.search-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 1rem;
  padding: 0.75rem 1rem;
  background: var(--bg-tertiary);
  border: 1px solid var(--border-primary);
  border-radius: 12px;
}

.search-bar svg {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-bar input {
  flex: 1;
  background: transparent;
  border: none;
  font-size: 16px;
  color: var(--text-primary);
}

.search-bar input::placeholder {
  color: var(--text-muted);
}

.search-bar input:focus {
  outline: none;
}

/* Loading State */
.loading-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  color: var(--text-muted);
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--border-primary);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Empty State */
.empty-state,
.error-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 2rem;
  text-align: center;
}

.empty-icon {
  font-size: 4rem;
  margin-bottom: 1rem;
}

.empty-state h2,
.error-state h2 {
  color: var(--text-primary);
  font-size: 1.25rem;
  margin: 0;
}

.empty-state p,
.error-state p {
  color: var(--text-muted);
  margin: 0;
}

/* Notes Tree */
.notes-tree {
  flex: 1;
  padding: 0 0.5rem 1rem;
}

/* FAB */
.fab {
  position: absolute;
  bottom: 1.5rem;
  right: 1.5rem;
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: var(--accent);
  color: white;
  border: none;
  box-shadow: 0 4px 16px rgba(59, 130, 246, 0.4);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s, box-shadow 0.2s;
  z-index: 50;
}

.fab:hover {
  transform: scale(1.05);
  box-shadow: 0 6px 20px rgba(99, 102, 241, 0.5);
}

.fab:active {
  transform: scale(0.95);
}

/* Modal Overlay */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

/* Create Menu */
.create-menu {
  background: var(--bg-secondary);
  border-radius: 16px 16px 0 0;
  width: 100%;
  max-width: 400px;
  padding: 0.5rem;
  margin-bottom: -1rem;
}

.create-menu button {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
  padding: 1rem;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 1rem;
  cursor: pointer;
  border-radius: 12px;
  transition: background 0.15s;
}

.create-menu button:hover {
  background: var(--bg-hover);
}

/* Input Modal */
.input-modal,
.confirm-modal {
  background: var(--bg-secondary);
  border-radius: 16px;
  width: 100%;
  max-width: 360px;
  padding: 1.5rem;
  margin-bottom: auto;
  margin-top: auto;
}

.input-modal h3,
.confirm-modal h3 {
  margin: 0 0 1rem;
  font-size: 1.25rem;
  color: var(--text-primary);
}

.confirm-modal p {
  color: var(--text-secondary);
  margin: 0 0 1.5rem;
  line-height: 1.5;
}

.input-modal input {
  width: 100%;
  padding: 0.875rem;
  border: 1px solid var(--border-primary);
  border-radius: 8px;
  font-size: 16px;
  background: var(--bg-tertiary);
  color: var(--text-primary);
  margin-bottom: 1rem;
}

.input-modal input:focus {
  outline: none;
  border-color: var(--accent);
}

.modal-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
}

.btn {
  padding: 0.75rem 1.25rem;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-primary {
  background: var(--accent);
  color: white;
}

.btn-secondary {
  background: var(--bg-tertiary);
  color: var(--text-primary);
}

.btn-danger {
  background: var(--danger);
  color: white;
}

@media (min-width: 900px) and (min-height: 600px) {
  .notes-list-view {
    padding-bottom: 1rem;
  }
  .notes-shell.is-tablet .list-pane {
    flex: 0 0 min(320px, 34%);
    max-width: 380px;
  }
  .detail-pane {
    display: flex;
    flex-direction: column;
  }
}
</style>
