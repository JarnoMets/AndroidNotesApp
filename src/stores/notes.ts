import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Note, NoteFolder, NotesTree, NoteWithAttachments, TreeItem } from '@/types'
import * as api from '@/api'

export const useNotesStore = defineStore('notes', () => {
  // State
  const folders = ref<NoteFolder[]>([])
  const notes = ref<Note[]>([])
  const currentNote = ref<NoteWithAttachments | null>(null)
  const expandedFolders = ref<Set<string>>(new Set())
  const loading = ref(false)
  const error = ref<string | null>(null)

  // Build tree structure
  const tree = computed<TreeItem[]>(() => {
    const buildTree = (parentId: string | null): TreeItem[] => {
      const items: TreeItem[] = []

      // Add folders
      folders.value
        .filter(f => f.parent_id === parentId)
        .sort((a, b) => a.position - b.position)
        .forEach(folder => {
          items.push({
            id: folder.id,
            name: folder.name,
            type: 'folder',
            parentId: folder.parent_id,
            position: folder.position,
            isImportant: folder.is_important,
            children: buildTree(folder.id),
            isExpanded: expandedFolders.value.has(folder.id),
          })
        })

      // Add notes
      notes.value
        .filter(n => n.folder_id === parentId)
        .sort((a, b) => a.position - b.position)
        .forEach(note => {
          items.push({
            id: note.id,
            name: note.title,
            type: 'note',
            parentId: note.folder_id,
            position: note.position,
            isImportant: note.is_important,
          })
        })

      return items
    }

    return buildTree(null)
  })

  // Actions
  async function fetchTree() {
    loading.value = true
    error.value = null
    try {
      const data: NotesTree = await api.getNotesTree()
      folders.value = data.folders
      notes.value = data.notes
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to fetch notes'
    } finally {
      loading.value = false
    }
  }

  async function fetchNote(id: string) {
    loading.value = true
    error.value = null
    try {
      currentNote.value = await api.getNote(id)
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to fetch note'
      currentNote.value = null
    } finally {
      loading.value = false
    }
  }

  async function createNote(title: string, folderId?: string | null): Promise<Note | null> {
    loading.value = true
    error.value = null
    try {
      const note = await api.createNote(title, folderId)
      notes.value.push(note)
      return note
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to create note'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateNote(id: string, updates: {
    title?: string
    content?: string
    description?: string
    isImportant?: boolean
  }): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const updated = await api.updateNote(
        id,
        updates.title,
        undefined,
        updates.content,
        updates.description,
        undefined,
        updates.isImportant
      )
      
      // Update local state
      const index = notes.value.findIndex(n => n.id === id)
      if (index !== -1) {
        notes.value[index] = { ...notes.value[index], ...updated }
      }
      
      if (currentNote.value?.id === id) {
        currentNote.value = { ...currentNote.value, ...updated }
      }
      
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to update note'
      return false
    } finally {
      loading.value = false
    }
  }

  async function deleteNote(id: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      await api.deleteNote(id)
      notes.value = notes.value.filter(n => n.id !== id)
      if (currentNote.value?.id === id) {
        currentNote.value = null
      }
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to delete note'
      return false
    } finally {
      loading.value = false
    }
  }

  async function createFolder(name: string, parentId?: string | null): Promise<NoteFolder | null> {
    loading.value = true
    error.value = null
    try {
      const folder = await api.createFolder(name, parentId)
      folders.value.push(folder)
      if (parentId) {
        expandedFolders.value.add(parentId)
      }
      return folder
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to create folder'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateFolder(id: string, updates: {
    name?: string
    isImportant?: boolean
  }): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const updated = await api.updateFolder(id, updates.name, undefined, undefined, updates.isImportant)
      const index = folders.value.findIndex(f => f.id === id)
      if (index !== -1) {
        folders.value[index] = { ...folders.value[index], ...updated }
      }
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to update folder'
      return false
    } finally {
      loading.value = false
    }
  }

  async function deleteFolder(id: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      await api.deleteFolder(id)
      folders.value = folders.value.filter(f => f.id !== id)
      // Also remove notes in this folder from local state
      notes.value = notes.value.filter(n => n.folder_id !== id)
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to delete folder'
      return false
    } finally {
      loading.value = false
    }
  }

  function toggleFolder(id: string) {
    if (expandedFolders.value.has(id)) {
      expandedFolders.value.delete(id)
    } else {
      expandedFolders.value.add(id)
    }
  }

  function clearCurrentNote() {
    currentNote.value = null
  }

  return {
    // State
    folders,
    notes,
    currentNote,
    expandedFolders,
    loading,
    error,
    
    // Computed
    tree,
    
    // Actions
    fetchTree,
    fetchNote,
    createNote,
    updateNote,
    deleteNote,
    createFolder,
    updateFolder,
    deleteFolder,
    toggleFolder,
    clearCurrentNote,
  }
})
