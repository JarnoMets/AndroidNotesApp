import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Drawing, DrawingFolder, DrawingsTree, StrokeData, TreeItem } from '@/types'
import { normalizeStrokeData } from '@/utils/drawingGeometry'
import { viewportOrientation } from '@/utils/drawingOrientation'
import * as api from '@/api'

export const useDrawingsStore = defineStore('drawings', () => {
  const folders = ref<DrawingFolder[]>([])
  const drawings = ref<Drawing[]>([])
  const currentDrawing = ref<Drawing | null>(null)
  const expandedFolders = ref<Set<string>>(new Set())
  const loading = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)

  const tree = computed<TreeItem[]>(() => {
    const buildTree = (parentId: string | null): TreeItem[] => {
      const items: TreeItem[] = []

      folders.value
        .filter((f) => f.parent_id === parentId)
        .sort((a, b) => a.position - b.position)
        .forEach((folder) => {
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

      drawings.value
        .filter((d) => d.folder_id === parentId)
        .sort((a, b) => a.position - b.position)
        .forEach((drawing) => {
          items.push({
            id: drawing.id,
            name: drawing.title,
            type: 'drawing',
            parentId: drawing.folder_id,
            position: drawing.position,
            isImportant: drawing.is_important,
          })
        })

      return items
    }

    return buildTree(null)
  })

  async function fetchTree() {
    loading.value = true
    error.value = null
    try {
      const data: DrawingsTree = await api.getDrawingsTree()
      folders.value = data.folders
      drawings.value = data.drawings
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to fetch drawings'
    } finally {
      loading.value = false
    }
  }

  async function fetchDrawing(id: string) {
    loading.value = true
    error.value = null
    try {
      const drawing = await api.getDrawing(id)
      currentDrawing.value = {
        ...drawing,
        stroke_data: normalizeStrokeData(drawing.stroke_data, drawing.canvas_width, drawing.canvas_height),
      }
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to fetch drawing'
      currentDrawing.value = null
    } finally {
      loading.value = false
    }
  }

  async function createDrawing(title: string, folderId?: string | null): Promise<Drawing | null> {
    loading.value = true
    error.value = null
    try {
      const drawing = await api.createDrawing(title, folderId, undefined, viewportOrientation())
      drawings.value.push(drawing)
      return drawing
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to create drawing'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateDrawing(
    id: string,
    updates: { title?: string; isImportant?: boolean },
  ): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const updated = await api.updateDrawing(id, updates.title, undefined, undefined, undefined, updates.isImportant)
      const index = drawings.value.findIndex((d) => d.id === id)
      if (index !== -1) {
        drawings.value[index] = { ...drawings.value[index], ...updated }
      }
      if (currentDrawing.value?.id === id) {
        currentDrawing.value = { ...currentDrawing.value, ...updated }
      }
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to update drawing'
      return false
    } finally {
      loading.value = false
    }
  }

  async function saveStrokes(
    id: string,
    strokeData: StrokeData,
    orientation?: string,
  ): Promise<boolean> {
    saving.value = true
    error.value = null
    try {
      const updated = await api.updateDrawingStrokes(
        id,
        strokeData,
        strokeData.width,
        strokeData.height,
        orientation,
      )
      // Keep local ink as-is — re-applying server stroke_data forces a full canvas rebuild mid-edit.
      if (currentDrawing.value?.id === id) {
        currentDrawing.value = {
          ...currentDrawing.value,
          updated_at: updated.updated_at,
          canvas_width: updated.canvas_width,
          canvas_height: updated.canvas_height,
          preview_filename: updated.preview_filename,
        }
      }
      const index = drawings.value.findIndex((d) => d.id === id)
      if (index !== -1) {
        drawings.value[index] = {
          ...drawings.value[index],
          updated_at: updated.updated_at,
          canvas_width: updated.canvas_width,
          canvas_height: updated.canvas_height,
          orientation: updated.orientation,
        }
      }
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to save strokes'
      return false
    } finally {
      saving.value = false
    }
  }

  async function deleteDrawing(id: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      await api.deleteDrawing(id)
      drawings.value = drawings.value.filter((d) => d.id !== id)
      if (currentDrawing.value?.id === id) {
        currentDrawing.value = null
      }
      return true
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to delete drawing'
      return false
    } finally {
      loading.value = false
    }
  }

  async function createFolder(name: string, parentId?: string | null): Promise<DrawingFolder | null> {
    loading.value = true
    error.value = null
    try {
      const folder = await api.createDrawingFolder(name, parentId)
      folders.value.push(folder)
      if (parentId) expandedFolders.value.add(parentId)
      return folder
    } catch (e: any) {
      error.value = typeof e === 'string' ? e : e.message || 'Failed to create folder'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateFolder(id: string, updates: { name?: string; isImportant?: boolean }): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const updated = await api.updateDrawingFolder(id, updates.name, undefined, undefined, updates.isImportant)
      const index = folders.value.findIndex((f) => f.id === id)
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
      await api.deleteDrawingFolder(id)
      folders.value = folders.value.filter((f) => f.id !== id)
      drawings.value = drawings.value.filter((d) => d.folder_id !== id)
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

  function clearCurrentDrawing() {
    currentDrawing.value = null
  }

  return {
    folders,
    drawings,
    currentDrawing,
    expandedFolders,
    loading,
    saving,
    error,
    tree,
    fetchTree,
    fetchDrawing,
    createDrawing,
    updateDrawing,
    saveStrokes,
    deleteDrawing,
    createFolder,
    updateFolder,
    deleteFolder,
    toggleFolder,
    clearCurrentDrawing,
  }
})
