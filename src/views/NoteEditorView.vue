<template>
  <div class="note-editor-view">
    <!-- Header -->
    <header class="header safe-area-top">
      <button v-if="!embedded" class="icon-btn" @click="goBack">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      <div class="header-center">
        <span v-if="isDirty" class="unsaved-indicator">•</span>
        <span class="header-title">{{ isEditing ? 'Editing' : 'Note' }}</span>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="icon-btn"
          :class="{ active: showAiHelper }"
          title="AI helper"
          @click="toggleAiHelper"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </button>
        <button v-if="!isEditing" class="icon-btn" @click="startEditing">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button v-else class="icon-btn done-btn" @click="stopEditing">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </button>
        <button class="icon-btn" @click="showMenu = !showMenu">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="2"/>
            <circle cx="12" cy="12" r="2"/>
            <circle cx="12" cy="19" r="2"/>
          </svg>
        </button>
      </div>
    </header>

    <!-- Dropdown Menu -->
    <div v-if="showMenu" class="dropdown-menu">
      <button @click="toggleImportant">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
        {{ currentNote?.is_important ? 'Remove from important' : 'Mark as important' }}
      </button>
      <button @click="createNoteInFolder">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
          <line x1="12" y1="11" x2="12" y2="17"/>
          <line x1="9" y1="14" x2="15" y2="14"/>
        </svg>
        New note in folder
      </button>
      <button @click="showRenameModal = true; showMenu = false">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
        </svg>
        Rename
      </button>
      <div class="menu-divider"></div>
      <button @click="showDeleteModal = true; showMenu = false" class="danger">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        </svg>
        Delete note
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="notesStore.loading && !currentNote" class="loading-state">
      <div class="spinner"></div>
    </div>

    <!-- Error State -->
    <div v-else-if="notesStore.error" class="error-state">
      <p>{{ notesStore.error }}</p>
      <button @click="loadNote" class="btn btn-secondary">Try again</button>
    </div>

    <!-- Note Content -->
    <div v-else-if="currentNote" class="note-content">
      <!-- Title -->
      <div class="note-title-section">
        <h1 
          v-if="!isEditingTitle" 
          @click="isEditing && (isEditingTitle = true)"
          :class="{ editable: isEditing }"
        >
          {{ currentNote.title }}
        </h1>
        <input
          v-else
          ref="titleInput"
          v-model="editedTitle"
          type="text"
          class="title-input"
          @blur="saveTitle"
          @keydown.enter="saveTitle"
          @keydown.escape="cancelEditTitle"
        />
        <span v-if="currentNote.is_important" class="important-badge">⭐</span>
      </div>

      <!-- Meta Info -->
      <div class="note-meta">
        <span>Last edited {{ formatDate(currentNote.updated_at) }}</span>
      </div>

      <!-- Toolbar (only in edit mode) -->
      <div v-if="isEditing && editor" class="editor-toolbar">
        <div class="toolbar-row">
          <button 
            @click="editor.chain().focus().toggleBold().run()"
            :class="{ active: editor.isActive('bold') }"
            title="Bold"
          >
            <strong>B</strong>
          </button>
          <button 
            @click="editor.chain().focus().toggleItalic().run()"
            :class="{ active: editor.isActive('italic') }"
            title="Italic"
          >
            <em>I</em>
          </button>
          <button 
            @click="editor.chain().focus().toggleUnderline().run()"
            :class="{ active: editor.isActive('underline') }"
            title="Underline"
          >
            <u>U</u>
          </button>
          <button 
            @click="editor.chain().focus().toggleStrike().run()"
            :class="{ active: editor.isActive('strike') }"
            title="Strikethrough"
          >
            <s>S</s>
          </button>
          <div class="toolbar-divider"></div>
          <button 
            @click="editor.chain().focus().toggleHeading({ level: 1 }).run()"
            :class="{ active: editor.isActive('heading', { level: 1 }) }"
          >H1</button>
          <button 
            @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"
            :class="{ active: editor.isActive('heading', { level: 2 }) }"
          >H2</button>
          <div class="toolbar-divider"></div>
          <button 
            @click="editor.chain().focus().toggleBulletList().run()"
            :class="{ active: editor.isActive('bulletList') }"
          >•</button>
          <button 
            @click="editor.chain().focus().toggleOrderedList().run()"
            :class="{ active: editor.isActive('orderedList') }"
          >1.</button>
          <button 
            @click="editor.chain().focus().toggleTaskList().run()"
            :class="{ active: editor.isActive('taskList') }"
          >☑</button>
          <div class="toolbar-divider"></div>
          <button 
            @click="editor.chain().focus().toggleBlockquote().run()"
            :class="{ active: editor.isActive('blockquote') }"
          >"</button>
          <button 
            @click="editor.chain().focus().toggleCodeBlock().run()"
            :class="{ active: editor.isActive('codeBlock') }"
          >&lt;/&gt;</button>
        </div>
      </div>

      <!-- Editor / read view -->
      <div class="editor-wrapper" @click="handleEditorClick">
        <div
          v-if="!isEditing"
          ref="noteViewRef"
          class="note-markdown-view"
          v-html="readModeHtml"
        />
        <editor-content
          v-else
          :editor="editor"
          class="tiptap-editor"
        />
      </div>
    </div>

    <!-- Rename Modal -->
    <div v-if="showRenameModal" class="modal-overlay" @click="showRenameModal = false">
      <div class="input-modal" @click.stop>
        <h3>Rename Note</h3>
        <input
          ref="renameInput"
          v-model="renameValue"
          type="text"
          placeholder="Note title"
          @keydown.enter="submitRename"
          @keydown.escape="showRenameModal = false"
        />
        <div class="modal-actions">
          <button class="btn btn-secondary" @click="showRenameModal = false">Cancel</button>
          <button class="btn btn-primary" @click="submitRename">Rename</button>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div v-if="showDeleteModal" class="modal-overlay" @click="showDeleteModal = false">
      <div class="confirm-modal" @click.stop>
        <h3>Delete Note?</h3>
        <p>This action cannot be undone.</p>
        <div class="modal-actions">
          <button class="btn btn-secondary" @click="showDeleteModal = false">Cancel</button>
          <button class="btn btn-danger" @click="confirmDelete">Delete</button>
        </div>
      </div>
    </div>

    <ChatHelperSheet
      :visible="showAiHelper"
      :entity-label="currentNote ? `Note: ${currentNote.title || 'Untitled'}` : undefined"
      @close="showAiHelper = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import { TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import TaskList from '@tiptap/extension-task-list'
import { Markdown } from '@tiptap/markdown'
import { useNotesStore } from '@/stores/notes'
import { useChatStore } from '@/stores/chat'
import ChatHelperSheet from '@/components/chat/ChatHelperSheet.vue'
import { WikiLink } from '@/extensions/WikiLink'
import { TaskItemWithTodoId, applyTodoIdsToEditor } from '@/extensions/TaskItemWithTodoId'
import {
  extractTodoIdsInOrder,
  looksLikeHtml,
  stripTodoComments,
} from '@/utils/noteContent'
import { markdownToHtml } from '@/utils/noteMarkdown'
import { mountMermaidViewers, unmountMermaidViewers } from '@/utils/mermaidRender'
import { subscribeToRealtimeEvents, type RealtimeEvent } from '@/composables/useRealtimeEvents'

defineProps<{
  embedded?: boolean
}>()

const router = useRouter()
const route = useRoute()
const notesStore = useNotesStore()
const chatStore = useChatStore()

const showMenu = ref(false)
const showAiHelper = ref(false)
const showRenameModal = ref(false)
const showDeleteModal = ref(false)
const isEditing = ref(false)
const isEditingTitle = ref(false)
const editedTitle = ref('')
const renameValue = ref('')
const isDirty = ref(false)
const suppressEditorUpdates = ref(false)
const saveTimeout = ref<ReturnType<typeof setTimeout> | null>(null)
const titleInput = ref<HTMLInputElement | null>(null)
const renameInput = ref<HTMLInputElement | null>(null)
const noteViewRef = ref<HTMLElement | null>(null)
const lastLocalSaveAt = ref(0)
let unsubscribeRealtime: (() => void) | null = null

const readModeHtml = computed(() => {
  if (!currentNote.value?.content) return ''
  const raw = currentNote.value.content
  if (looksLikeHtml(raw)) return raw
  return markdownToHtml(stripTodoComments(raw))
})

const currentNote = computed(() => notesStore.currentNote)

function toggleAiHelper() {
  showAiHelper.value = !showAiHelper.value
  showMenu.value = false
  if (showAiHelper.value && currentNote.value?.id) {
    chatStore.setEntityContext({ activeNoteId: currentNote.value.id })
  }
}
const noteId = computed(() => route.params.id as string)

const editor = useEditor({
  extensions: [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
    }),
    Underline,
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    Link.configure({
      openOnClick: true,
      HTMLAttributes: { class: 'editor-link' },
    }),
    Image.configure({
      inline: true,
      HTMLAttributes: { class: 'editor-image' },
    }),
    Placeholder.configure({ placeholder: 'Start writing...' }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    TaskList.configure({ HTMLAttributes: { class: 'task-list' } }),
    TaskItemWithTodoId.configure({ nested: true, HTMLAttributes: { class: 'task-item' } }),
    WikiLink,
    Markdown,
  ],
  content: '',
  editable: false,
  onUpdate: () => {
    if (suppressEditorUpdates.value) return
    if (isEditing.value) {
      isDirty.value = true
      debouncedSave()
    }
  },
})

function setEditorFromApiContent(raw: string) {
  const ed = editor.value
  if (!ed) return

  suppressEditorUpdates.value = true
  try {
    if (!raw) {
      ed.commands.setContent('', { emitUpdate: false })
      return
    }

    if (looksLikeHtml(raw)) {
      ed.commands.setContent(raw, { contentType: 'html', emitUpdate: false })
      applyTodoIdsToEditor(ed)
      return
    }

    const todoIds = extractTodoIdsInOrder(raw)
    const markdown = stripTodoComments(raw)
    ed.commands.setContent(markdown, { contentType: 'markdown', emitUpdate: false })
    applyTodoIdsToEditor(ed, todoIds)
  } finally {
    suppressEditorUpdates.value = false
  }
}

function getApiContentFromEditor(): string {
  const ed = editor.value
  if (!ed) return ''
  suppressEditorUpdates.value = true
  try {
    applyTodoIdsToEditor(ed)
  } finally {
    suppressEditorUpdates.value = false
  }
  return ed.getMarkdown()
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  
  // Less than 1 minute
  if (diff < 60000) return 'just now'
  // Less than 1 hour
  if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`
  // Less than 1 day
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  // Less than 1 week
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`
  
  return date.toLocaleDateString()
}

async function loadNote() {
  await notesStore.fetchNote(noteId.value)
  if (currentNote.value) {
    setEditorFromApiContent(currentNote.value.content || '')
    isDirty.value = false
    if (!isEditing.value) {
      await nextTick()
      mountMermaidViewers(noteViewRef.value)
    }
  }
}

async function softReloadFromRemote() {
  if (isDirty.value || isEditing.value) return
  if (Date.now() - lastLocalSaveAt.value < 2000) return
  await notesStore.fetchNote(noteId.value)
  if (!currentNote.value) return
  setEditorFromApiContent(currentNote.value.content || '')
  if (!isEditing.value) {
    await nextTick()
    mountMermaidViewers(noteViewRef.value)
  }
}

function handleRealtimeEvent(event: RealtimeEvent) {
  if (event.topic !== 'note') return
  if (event.note_id !== noteId.value) return
  if (event.action === 'deleted') return
  void softReloadFromRemote()
}

watch(readModeHtml, async () => {
  if (!isEditing.value) {
    await nextTick()
    mountMermaidViewers(noteViewRef.value)
  }
})

function startEditing() {
  unmountMermaidViewers(noteViewRef.value)
  isEditing.value = true
  editor.value?.setEditable(true)
  editor.value?.commands.focus('end')
}

function stopEditing() {
  isEditing.value = false
  editor.value?.setEditable(false)
  if (isDirty.value) {
    void flushPendingSave()
  }
  nextTick(() => mountMermaidViewers(noteViewRef.value))
}

function handleEditorClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  const wiki = target?.closest?.('a.wiki-link') as HTMLElement | null
  if (wiki) {
    event.preventDefault()
    const type = wiki.getAttribute('data-wiki-type')
    const id = wiki.getAttribute('data-wiki-id')
    if (type === 'note' && id) {
      router.push(`/notes/${id}`)
      return
    }
    if (type === 'drawing' && id) {
      router.push(`/drawings/${id}`)
      return
    }
  }

  if (!isEditing.value) return
  isEditingTitle.value = false
}

async function saveTitle() {
  if (!currentNote.value || !isEditingTitle.value) return
  const newTitle = editedTitle.value.trim()
  if (newTitle && newTitle !== currentNote.value.title) {
    await notesStore.updateNote(currentNote.value.id, { title: newTitle })
  }
  isEditingTitle.value = false
}

function cancelEditTitle() {
  isEditingTitle.value = false
  editedTitle.value = ''
}

function debouncedSave() {
  if (saveTimeout.value) {
    clearTimeout(saveTimeout.value)
  }
  saveTimeout.value = setTimeout(saveNote, 1500)
}

async function saveNote() {
  if (!currentNote.value || !editor.value) return
  const content = getApiContentFromEditor()
  await notesStore.updateNote(currentNote.value.id, { content })
  lastLocalSaveAt.value = Date.now()
  isDirty.value = false
}

async function flushPendingSave() {
  if (saveTimeout.value) {
    clearTimeout(saveTimeout.value)
    saveTimeout.value = null
  }
  if (isDirty.value) {
    await saveNote()
  }
}

async function createNoteInFolder() {
  showMenu.value = false
  if (!currentNote.value) return
  await flushPendingSave()
  const note = await notesStore.createNote('Untitled note', currentNote.value.folder_id)
  if (note) {
    router.push(`/notes/${note.id}`)
  }
}

async function toggleImportant() {
  showMenu.value = false
  if (!currentNote.value) return
  await notesStore.updateNote(currentNote.value.id, {
    isImportant: !currentNote.value.is_important
  })
}

async function submitRename() {
  if (!renameValue.value.trim() || !currentNote.value) return
  await notesStore.updateNote(currentNote.value.id, { title: renameValue.value.trim() })
  showRenameModal.value = false
}

async function confirmDelete() {
  if (!currentNote.value) return
  await notesStore.deleteNote(currentNote.value.id)
  showDeleteModal.value = false
  router.push('/notes')
}

async function goBack() {
  await flushPendingSave()
  notesStore.clearCurrentNote()
  router.push('/notes')
}

// Watch for title editing
watch(isEditingTitle, async (editing) => {
  if (editing && currentNote.value) {
    editedTitle.value = currentNote.value.title
    await nextTick()
    titleInput.value?.focus()
    titleInput.value?.select()
  }
})

// Watch for rename modal
watch(showRenameModal, async (visible) => {
  if (visible && currentNote.value) {
    renameValue.value = currentNote.value.title
    await nextTick()
    renameInput.value?.focus()
    renameInput.value?.select()
  }
})

// Close menu on outside click
function handleOutsideClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (!target.closest('.header-actions') && !target.closest('.dropdown-menu')) {
    showMenu.value = false
  }
}

onMounted(() => {
  ;(window as unknown as { __openNote?: (id: string) => void }).__openNote = (id: string) => {
    router.push(`/notes/${id}`)
  }
  ;(window as unknown as { __openDrawing?: (id: string) => void }).__openDrawing = (id: string) => {
    router.push(`/drawings/${id}`)
  }
  unsubscribeRealtime = subscribeToRealtimeEvents(handleRealtimeEvent)
  loadNote()
  document.addEventListener('click', handleOutsideClick)
})

watch(noteId, async () => {
  await flushPendingSave()
  isEditing.value = false
  loadNote()
})

onBeforeRouteLeave(async () => {
  await flushPendingSave()
})

onBeforeUnmount(() => {
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  document.removeEventListener('click', handleOutsideClick)
  unmountMermaidViewers(noteViewRef.value)
  if (saveTimeout.value) {
    clearTimeout(saveTimeout.value)
  }
  void flushPendingSave()
  editor.value?.destroy()
})
</script>

<style scoped>
.note-editor-view {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  height: 100%;
  background: var(--bg-primary);
}

/* Header */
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

.header-center {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.header-title {
  font-weight: 600;
  color: var(--text-secondary);
}

.unsaved-indicator {
  color: var(--accent);
  font-size: 1.5rem;
  line-height: 1;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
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

.icon-btn.active {
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 15%, transparent);
}

.done-btn {
  color: var(--success);
}

/* Dropdown Menu */
.dropdown-menu {
  position: absolute;
  top: 56px;
  right: 0.5rem;
  background: var(--bg-tertiary);
  border: 1px solid var(--border-primary);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  min-width: 200px;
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

.menu-divider {
  height: 1px;
  background: var(--border-primary);
  margin: 0.25rem 0;
}

/* Loading & Error States */
.loading-state,
.error-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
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

/* Note Content */
.note-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.note-title-section {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 1rem 0.5rem;
}

.note-title-section h1 {
  flex: 1;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
  line-height: 1.3;
}

.note-title-section h1.editable {
  cursor: text;
}

.title-input {
  flex: 1;
  font-size: 1.5rem;
  font-weight: 700;
  background: transparent;
  border: none;
  color: var(--text-primary);
  padding: 0;
}

.title-input:focus {
  outline: none;
}

.important-badge {
  font-size: 1rem;
}

.note-meta {
  padding: 0 1rem 0.5rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

/* Editor Toolbar */
.editor-toolbar {
  padding: 0.5rem;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-primary);
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.toolbar-row {
  display: flex;
  gap: 2px;
  min-width: max-content;
}

.editor-toolbar button {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  color: var(--text-secondary);
  transition: all 0.15s;
  flex-shrink: 0;
}

.editor-toolbar button:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.editor-toolbar button.active {
  background: var(--accent-light);
  color: var(--accent);
}

.toolbar-divider {
  width: 1px;
  height: 24px;
  background: var(--border-primary);
  margin: 6px 4px;
  flex-shrink: 0;
}

/* Editor */
.editor-wrapper {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.note-markdown-view {
  min-height: 100%;
  color: var(--text-primary);
  line-height: 1.7;
  font-size: 1rem;
}

.note-markdown-view :deep(h1) {
  font-size: 1.75em;
  margin: 1em 0 0.5em;
  font-weight: 700;
}

.note-markdown-view :deep(h2) {
  font-size: 1.4em;
  margin: 1em 0 0.5em;
  font-weight: 600;
}

.note-markdown-view :deep(h3) {
  font-size: 1.15em;
  margin: 1em 0 0.5em;
  font-weight: 600;
}

.note-markdown-view :deep(p) {
  margin: 0.75em 0;
}

.note-markdown-view :deep(pre) {
  background: var(--bg-tertiary);
  border-radius: 6px;
  padding: 0.75rem;
  overflow-x: auto;
}

.note-markdown-view :deep(code) {
  font-family: ui-monospace, monospace;
  font-size: 0.9em;
}

.note-markdown-view :deep(.md-link) {
  color: var(--accent);
  text-decoration: underline;
}

.note-markdown-view :deep(.note-mermaid) {
  margin: 0.75rem 0;
}

.tiptap-editor {
  min-height: 100%;
  color: var(--text-primary);
  line-height: 1.7;
}

.tiptap-editor.read-only {
  cursor: default;
}

.tiptap-editor :deep(.tiptap) {
  outline: none;
  min-height: 100%;
}

.tiptap-editor :deep(.tiptap p.is-editor-empty:first-child::before) {
  color: var(--text-muted);
  content: attr(data-placeholder);
  float: left;
  height: 0;
  pointer-events: none;
}

/* Editor Content Styles */
.tiptap-editor :deep(h1) { 
  font-size: 1.75em; 
  margin: 1em 0 0.5em; 
  color: var(--text-primary);
  font-weight: 700;
}

.tiptap-editor :deep(h2) { 
  font-size: 1.4em; 
  margin: 1em 0 0.5em; 
  color: var(--text-primary);
  font-weight: 600;
}

.tiptap-editor :deep(h3) { 
  font-size: 1.2em; 
  margin: 1em 0 0.5em; 
  color: var(--text-primary);
  font-weight: 600;
}

.tiptap-editor :deep(p) { 
  margin: 0.75em 0; 
}

.tiptap-editor :deep(blockquote) {
  border-left: 3px solid var(--accent);
  padding-left: 1rem;
  margin: 1rem 0;
  color: var(--text-secondary);
  font-style: italic;
}

.tiptap-editor :deep(pre) {
  background: var(--bg-tertiary);
  padding: 1rem;
  border-radius: 8px;
  overflow-x: auto;
  font-family: monospace;
  font-size: 0.9em;
  margin: 1rem 0;
}

.tiptap-editor :deep(code) {
  background: var(--bg-tertiary);
  padding: 0.2em 0.4em;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.9em;
}

.tiptap-editor :deep(pre code) {
  background: none;
  padding: 0;
}

.tiptap-editor :deep(.editor-link) {
  color: var(--accent);
  text-decoration: none;
}

.tiptap-editor :deep(.wiki-link) {
  color: var(--accent);
  text-decoration: underline;
  cursor: pointer;
  font-weight: 500;
}

.tiptap-editor :deep(.editor-image) {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  margin: 1rem 0;
}

.tiptap-editor :deep(ul),
.tiptap-editor :deep(ol) {
  padding-left: 1.5rem;
  margin: 0.75rem 0;
}

.tiptap-editor :deep(li) {
  margin: 0.35rem 0;
}

.tiptap-editor :deep(.task-list) {
  list-style: none;
  padding-left: 0;
}

.tiptap-editor :deep(.task-item) {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin: 0.5rem 0;
}

.tiptap-editor :deep(.task-item > label input[type="checkbox"]) {
  width: 20px;
  height: 20px;
  cursor: pointer;
  accent-color: var(--accent);
}

.tiptap-editor :deep(.task-item[data-checked="true"] > div) {
  text-decoration: line-through;
  color: var(--text-muted);
}

/* Modal Styles */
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

.input-modal,
.confirm-modal {
  background: var(--bg-secondary);
  border-radius: 16px;
  width: 100%;
  max-width: 360px;
  padding: 1.5rem;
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
</style>
