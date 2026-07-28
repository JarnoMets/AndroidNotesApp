<template>
  <div class="drawings-shell" :class="shellClasses">
    <div class="list-pane" :class="{ 'list-hidden': !isTablet && selectedId }">
      <header class="header safe-area-top">
        <h1>Drawings</h1>
      </header>

      <div class="search-bar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input v-model="searchQuery" type="text" placeholder="Search drawings..." />
      </div>

      <div v-if="drawingsStore.loading && !drawingsStore.tree.length" class="loading-state">
        <div class="spinner"></div>
        <p>Loading drawings...</p>
      </div>

      <div v-else-if="drawingsStore.error" class="error-state">
        <p>{{ drawingsStore.error }}</p>
        <button class="btn btn-secondary" @click="drawingsStore.fetchTree()">Try again</button>
      </div>

      <div v-else-if="!drawingsStore.tree.length" class="empty-state">
        <div class="empty-icon">✏️</div>
        <h2>No drawings yet</h2>
        <p>Create a sketch to get started</p>
      </div>

      <div v-else class="tree">
        <TreeItem
          v-for="item in filteredTree"
          :key="item.id"
          :item="item"
          leaf-label="Drawing"
          :selected-id="selectedId"
          @select="handleSelect"
          @toggle-folder="drawingsStore.toggleFolder"
          @create-note="handleCreateDrawing"
          @create-folder="handleCreateFolder"
          @rename="handleRename"
          @delete="handleDelete"
        />
      </div>

      <button class="fab" @click="showCreateMenu = true" aria-label="Create">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </button>
    </div>

    <div v-if="isTablet" class="detail-pane">
      <DrawingEditorView v-if="selectedId" :key="selectedId" embedded :drawing-id="selectedId" />
      <div v-else class="detail-empty">
        <p>Select a drawing or create a new one</p>
      </div>
    </div>

    <div v-if="showCreateMenu" class="modal-overlay" @click="showCreateMenu = false">
      <div class="create-menu" @click.stop>
        <button @click="handleCreateDrawing(null)">New Drawing</button>
        <button @click="handleCreateFolder(null)">New Folder</button>
      </div>
    </div>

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
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDrawingsStore } from '@/stores/drawings'
import TreeItem from '@/components/TreeItem.vue'
import DrawingEditorView from '@/views/DrawingEditorView.vue'
import type { TreeItem as TreeItemType } from '@/types'
import { useIsTablet } from '@/composables/useMediaQuery'
import { useDrawingUiStore } from '@/stores/drawingUi'

const route = useRoute()
const router = useRouter()
const drawingsStore = useDrawingsStore()
const drawingUi = useDrawingUiStore()
const isTablet = useIsTablet()

const shellClasses = computed(() => ({
  'is-tablet': isTablet.value,
  'has-detail': !!selectedId.value && isTablet.value,
  'canvas-fullscreen': drawingUi.fullscreen,
}))

const showCreateMenu = ref(false)
const searchQuery = ref('')
const inputRef = ref<HTMLInputElement | null>(null)

const selectedId = computed(() => {
  const id = route.params.id
  return typeof id === 'string' ? id : null
})

const inputModal = ref({
  visible: false,
  title: '',
  placeholder: '',
  value: '',
  confirmText: 'Create',
  action: '' as 'create-drawing' | 'create-folder' | 'rename-drawing' | 'rename-folder',
  targetId: null as string | null,
})

const deleteModal = ref({
  visible: false,
  type: '' as 'drawing' | 'folder',
  message: '',
  targetId: '',
})

const filteredTree = computed(() => {
  if (!searchQuery.value.trim()) return drawingsStore.tree
  const query = searchQuery.value.toLowerCase()
  const filterItems = (items: TreeItemType[]): TreeItemType[] =>
    items.reduce((acc: TreeItemType[], item) => {
      if (item.type === 'folder') {
        const children = filterItems(item.children || [])
        if (children.length > 0 || item.name.toLowerCase().includes(query)) {
          acc.push({ ...item, children, isExpanded: true })
        }
      } else if (item.name.toLowerCase().includes(query)) {
        acc.push(item)
      }
      return acc
    }, [])
  return filterItems(drawingsStore.tree)
})

function handleSelect(item: TreeItemType) {
  if (item.type === 'drawing') {
    router.push(`/drawings/${item.id}`)
  }
}

async function handleCreateDrawing(parentId: string | null) {
  showCreateMenu.value = false
  inputModal.value = {
    visible: true,
    title: 'New Drawing',
    placeholder: 'Drawing title',
    value: '',
    confirmText: 'Create',
    action: 'create-drawing',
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
    placeholder: item.type === 'folder' ? 'Folder name' : 'Drawing title',
    value: item.name,
    confirmText: 'Rename',
    action: item.type === 'folder' ? 'rename-folder' : 'rename-drawing',
    targetId: item.id,
  }
  await nextTick()
  inputRef.value?.focus()
  inputRef.value?.select()
}

function handleDelete(item: TreeItemType) {
  deleteModal.value = {
    visible: true,
    type: item.type === 'folder' ? 'folder' : 'drawing',
    message: `"${item.name}" will be permanently deleted.`,
    targetId: item.id,
  }
}

async function submitInput() {
  if (!inputModal.value.value.trim()) return
  const { action, targetId, value } = inputModal.value
  inputModal.value.visible = false

  switch (action) {
    case 'create-drawing': {
      const drawing = await drawingsStore.createDrawing(value.trim(), targetId)
      if (drawing) router.push(`/drawings/${drawing.id}`)
      break
    }
    case 'create-folder':
      await drawingsStore.createFolder(value.trim(), targetId)
      break
    case 'rename-drawing':
      if (targetId) await drawingsStore.updateDrawing(targetId, { title: value.trim() })
      break
    case 'rename-folder':
      if (targetId) await drawingsStore.updateFolder(targetId, { name: value.trim() })
      break
  }
}

async function confirmDelete() {
  const { type, targetId } = deleteModal.value
  deleteModal.value.visible = false
  if (type === 'drawing') {
    await drawingsStore.deleteDrawing(targetId)
    if (selectedId.value === targetId) router.push('/drawings')
  } else {
    await drawingsStore.deleteFolder(targetId)
  }
}

watch(isTablet, (tablet) => {
  // On phone, /drawings/:id is handled by DrawingEditorView route alone
  if (!tablet && selectedId.value && route.name === 'drawings') {
    router.replace(`/drawings/${selectedId.value}`)
  }
})

onMounted(() => {
  void drawingsStore.fetchTree()
})
</script>

<style scoped>
.drawings-shell {
  display: flex;
  flex: 1;
  min-height: 100%;
  background: var(--bg-primary);
}

.list-pane {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  position: relative;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-primary);
  position: sticky;
  top: 0;
  z-index: 10;
}

.header h1 {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0;
}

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

.search-bar svg { color: var(--text-muted); flex-shrink: 0; }
.search-bar input {
  flex: 1;
  background: transparent;
  border: none;
  font-size: 16px;
  color: var(--text-primary);
}
.search-bar input:focus { outline: none; }

.tree {
  flex: 1;
  padding: 0 0.5rem 5rem;
}

.loading-state,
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
  color: var(--text-muted);
}

.empty-icon { font-size: 3rem; margin-bottom: 0.5rem; }
.empty-state h2 { color: var(--text-primary); font-size: 1.25rem; margin: 0; }

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--border-primary);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.fab {
  position: absolute;
  bottom: 1.25rem;
  right: 1.25rem;
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: var(--accent);
  color: white;
  border: none;
  box-shadow: var(--shadow-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}

.detail-pane {
  display: none;
  flex: 1.4;
  min-width: 0;
  border-left: 1px solid var(--border-primary);
  background: var(--bg-primary);
}

.detail-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  padding: 2rem;
}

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

.create-menu {
  background: var(--bg-secondary);
  border-radius: 16px 16px 0 0;
  width: 100%;
  max-width: 400px;
  padding: 0.5rem;
  margin-bottom: -1rem;
}

.create-menu button {
  display: block;
  width: 100%;
  padding: 1rem;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 1rem;
  text-align: left;
  border-radius: 12px;
}

.create-menu button:hover { background: var(--bg-hover); }

.input-modal,
.confirm-modal {
  background: var(--bg-secondary);
  border-radius: 16px;
  width: 100%;
  max-width: 360px;
  padding: 1.5rem;
  margin: auto;
}

.input-modal h3,
.confirm-modal h3 { margin: 0 0 1rem; }
.confirm-modal p { color: var(--text-secondary); margin: 0 0 1.5rem; }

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

.modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; }

.btn {
  padding: 0.75rem 1.25rem;
  border-radius: 8px;
  font-weight: 600;
  border: none;
}
.btn-primary { background: var(--accent); color: white; }
.btn-secondary { background: var(--bg-tertiary); color: var(--text-primary); }
.btn-danger { background: var(--danger); color: white; }

@media (min-width: 900px) and (min-height: 600px) {
  .drawings-shell.is-tablet .list-pane {
    flex: 0 0 min(320px, 34%);
    max-width: 380px;
    border-right: 1px solid var(--border-primary);
  }
  .detail-pane { display: flex; flex-direction: column; }
  .fab { bottom: 1.5rem; }

  .drawings-shell.canvas-fullscreen .list-pane {
    display: none;
  }
  .drawings-shell.canvas-fullscreen .detail-pane {
    flex: 1;
    border-left: none;
  }
}
</style>
