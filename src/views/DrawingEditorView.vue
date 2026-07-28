<template>
  <div class="drawing-editor-view">
    <header class="header safe-area-top">
      <button class="icon-btn" @click="goBack" aria-label="Back">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      <div class="header-center">
        <span v-if="dirty" class="unsaved-indicator" title="Unsaved changes">•</span>
        <input
          v-model="title"
          class="title-input"
          @change="saveTitle"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
        />
      </div>
      <button
        v-if="showExpandButton"
        class="icon-btn"
        type="button"
        :title="drawingUi.fullscreen ? 'Show list' : 'Expand canvas'"
        :aria-pressed="drawingUi.fullscreen"
        @click="toggleFullscreen"
      >
        <svg v-if="!drawingUi.fullscreen" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 3 21 3 21 9"/>
          <polyline points="9 21 3 21 3 15"/>
          <line x1="21" y1="3" x2="14" y2="10"/>
          <line x1="3" y1="21" x2="10" y2="14"/>
        </svg>
        <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="4 14 10 14 10 20"/>
          <polyline points="20 10 14 10 14 4"/>
          <line x1="14" y1="10" x2="21" y2="3"/>
          <line x1="3" y1="21" x2="10" y2="14"/>
        </svg>
      </button>
      <div v-else class="header-spacer" aria-hidden="true" />
    </header>

    <div v-if="drawingsStore.loading && !strokeData" class="loading-state">
      <div class="spinner"></div>
    </div>

    <div v-else-if="drawingsStore.error && !strokeData" class="error-state">
      <p>{{ drawingsStore.error }}</p>
      <p v-if="aiError" class="ai-error">{{ aiError }}</p>
      <button class="btn btn-secondary" @click="load">Try again</button>
    </div>

    <template v-else-if="strokeData">
      <DrawingToolbar
        v-model:tool="tool"
        v-model:color="color"
        v-model:width="brushWidth"
        v-model:show-grid="showGrid"
        :zoom="zoom"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :converting="converting"
        :beautifying="beautifying"
        :has-selection="hasSelection"
        @undo="canvasRef?.undo()"
        @redo="canvasRef?.redo()"
        @clear="canvasRef?.clear()"
        @zoom-in="zoomBy(1.15)"
        @zoom-out="zoomBy(1 / 1.15)"
        @reset-view="canvasRef?.fitToView()"
        @convert-full="convertToNote(true)"
        @convert-selection="convertToNote(false)"
        @beautify="runBeautify"
      />
      <DrawingOrientationFrame :orientation="orientation" :fullscreen="drawingUi.fullscreen">
        <DrawingCanvas
          ref="canvasRef"
          v-model="strokeData"
          v-model:zoom="zoom"
          v-model:pan-x="panX"
          v-model:pan-y="panY"
          :tool="tool"
          :color="color"
          :width="brushWidth"
          :show-grid="showGrid"
          @change="onStrokeChange"
          @history-change="onHistoryChange"
          @selection-change="onSelectionChange"
        />
      </DrawingOrientationFrame>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DrawingCanvas from '@/components/drawings/DrawingCanvas.vue'
import DrawingOrientationFrame from '@/components/drawings/DrawingOrientationFrame.vue'
import DrawingToolbar from '@/components/drawings/DrawingToolbar.vue'
import { useDrawingsStore } from '@/stores/drawings'
import { useDrawingUiStore } from '@/stores/drawingUi'
import { useNotesStore } from '@/stores/notes'
import * as api from '@/api'
import type { DrawingTool, StrokeData } from '@/types'
import { normalizeStrokeData } from '@/utils/drawingGeometry'
import { hasLocalOnlyStrokes, mergeStrokeData, strokeIdSet } from '@/utils/mergeStrokeData'
import { subscribeToRealtimeEvents, type RealtimeEvent } from '@/composables/useRealtimeEvents'
import {
  normalizeOrientation,
  viewportOrientation,
  type DrawingOrientation,
} from '@/utils/drawingOrientation'
import { useIsLandscape, useIsTablet } from '@/composables/useMediaQuery'

const props = defineProps<{
  embedded?: boolean
  drawingId?: string
}>()

const route = useRoute()
const router = useRouter()
const drawingsStore = useDrawingsStore()
const drawingUi = useDrawingUiStore()
const notesStore = useNotesStore()
const isTablet = useIsTablet()
const isLandscape = useIsLandscape()

const showExpandButton = computed(() => props.embedded || isTablet.value)

const canvasRef = ref<InstanceType<typeof DrawingCanvas> | null>(null)
const strokeData = ref<StrokeData | null>(null)
const title = ref('')
const tool = ref<DrawingTool>('pen')
const color = ref('#111111')
const brushWidth = ref(8)
const zoom = ref(0.5)
const panX = ref(0)
const panY = ref(0)
const showGrid = ref(false)
const dirty = ref(false)
const canUndo = ref(false)
const canRedo = ref(false)
const orientation = ref<DrawingOrientation>('portrait')
const converting = ref(false)
const beautifying = ref(false)
const hasSelection = ref(false)
const aiError = ref<string | null>(null)

const knownRemoteIds = new Set<string>()
let pendingStrokeSync = false
let syncInFlight = false
let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null
let lastRemoteStrokeSig = ''
let unsubscribeRealtime: (() => void) | null = null

async function pollVisionTask(taskId: string): Promise<string> {
  return api.pollChatTask(taskId, 120000)
}

function strokeSignature(data: StrokeData): string {
  return data.strokes.map((s) => s.id).join('\n')
}

function rememberRemoteIds(data: StrokeData) {
  knownRemoteIds.clear()
  for (const id of strokeIdSet(data)) knownRemoteIds.add(id)
}

function markLocalStrokeSave(data: StrokeData) {
  rememberRemoteIds(data)
  lastRemoteStrokeSig = strokeSignature(data)
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
let saveInFlight = false
let saveAgain = false

const activeId = () => props.drawingId || (route.params.id as string)

function syncOrientationFromViewport() {
  orientation.value = viewportOrientation()
}

function toggleFullscreen() {
  drawingUi.setFullscreen(!drawingUi.fullscreen)
}

async function load() {
  const id = activeId()
  if (!id) return
  await drawingsStore.fetchDrawing(id)
  const drawing = drawingsStore.currentDrawing
  if (!drawing) return
  title.value = drawing.title
  strokeData.value = normalizeStrokeData(drawing.stroke_data, drawing.canvas_width, drawing.canvas_height)
  orientation.value = normalizeOrientation(drawing.orientation)
  rememberRemoteIds(strokeData.value)
  lastRemoteStrokeSig = strokeSignature(strokeData.value)
  dirty.value = false
  await nextTick()
  canvasRef.value?.centerView()
}

function onStrokeChange() {
  dirty.value = true
  orientation.value = viewportOrientation()
  scheduleSave()
  if (pendingStrokeSync) {
    pendingStrokeSync = false
    void syncRemoteStrokes()
  }
}

function onSelectionChange(active: boolean) {
  hasSelection.value = active
}

function onHistoryChange(state: { canUndo: boolean; canRedo: boolean }) {
  canUndo.value = state.canUndo
  canRedo.value = state.canRedo
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    void saveNow()
  }, 3500)
}

async function saveNow() {
  if (!strokeData.value || !dirty.value) return
  const id = activeId()
  if (!id) return
  if (saveInFlight) {
    saveAgain = true
    return
  }
  saveInFlight = true
  const snapshot = strokeData.value
  const orient = orientation.value
  const ok = await drawingsStore.saveStrokes(id, snapshot, orient)
  saveInFlight = false
  if (ok && strokeData.value === snapshot) {
    dirty.value = false
    markLocalStrokeSave(snapshot)
  }
  if (saveAgain) {
    saveAgain = false
    if (dirty.value) scheduleSave()
  }
}

async function saveTitle() {
  const id = activeId()
  if (!id || !title.value.trim()) return
  await drawingsStore.updateDrawing(id, { title: title.value.trim() })
}

function zoomBy(factor: number) {
  zoom.value = Math.min(8, Math.max(0.08, zoom.value * factor))
}

function goBack() {
  drawingUi.clearFullscreen()
  router.push('/drawings')
}

async function convertToNote(fullCanvas: boolean) {
  const id = activeId()
  const drawing = drawingsStore.currentDrawing
  if (!id || !drawing || converting.value || beautifying.value) return
  if (!fullCanvas && !canvasRef.value?.hasSelection()) {
    aiError.value = 'Draw a selection first'
    return
  }
  converting.value = true
  aiError.value = null
  try {
    if (dirty.value) await saveNow()
    const blob = fullCanvas
      ? await canvasRef.value?.exportPreviewBlob()
      : await canvasRef.value?.exportSelectionBlob()
    if (!blob) throw new Error(fullCanvas ? 'Could not export drawing' : 'Draw a selection first')
    const imageBase64 = await api.blobToBase64(blob)
    const { task_id } = await api.convertDrawingToNote(id, imageBase64, false)
    const resultJson = await pollVisionTask(task_id)
    const parsed = JSON.parse(resultJson) as { title?: string; content?: string }
    const drawingTag = `[[drawing:${drawing.id}|${drawing.title}]]`
    const body = parsed.content?.trim() || ''
    const content = body.includes(`[[drawing:${drawing.id}`) ? body : body ? `${drawingTag}\n\n${body}` : drawingTag
    const note = await notesStore.createNote(
      parsed.title?.trim() || `From ${drawing.title}`,
      drawing.folder_id,
    )
    if (note) {
      await notesStore.updateNote(note.id, {
        content,
        description: `Converted from drawing ${drawing.title}`,
      })
      router.push(`/notes/${note.id}`)
    }
  } catch (e) {
    aiError.value = e instanceof Error ? e.message : 'Conversion failed'
  } finally {
    converting.value = false
  }
}

async function runBeautify() {
  const id = activeId()
  if (!id || converting.value || beautifying.value) return
  beautifying.value = true
  aiError.value = null
  try {
    if (dirty.value) await saveNow()
    const blob = await canvasRef.value?.exportPreviewBlob()
    if (!blob) throw new Error('Could not export drawing')
    const imageBase64 = await api.blobToBase64(blob)
    const { task_id } = await api.beautifyDrawing(
      id,
      imageBase64,
      false,
      strokeData.value?.width,
      strokeData.value?.height,
    )
    const resultJson = await pollVisionTask(task_id)
    const parsed = JSON.parse(resultJson) as { stroke_data?: StrokeData }
    if (!parsed.stroke_data || !strokeData.value) throw new Error('Beautify returned no strokes')
    strokeData.value = normalizeStrokeData(
      parsed.stroke_data,
      strokeData.value.width,
      strokeData.value.height,
    )
    canvasRef.value?.clearHistory?.()
    dirty.value = true
    await saveNow()
    await nextTick()
    canvasRef.value?.fitToView()
  } catch (e) {
    aiError.value = e instanceof Error ? e.message : 'Beautify failed'
  } finally {
    beautifying.value = false
  }
}

async function syncRemoteStrokes() {
  const id = activeId()
  if (!id || !strokeData.value) return
  if (canvasRef.value?.isDrawing?.()) {
    pendingStrokeSync = true
    return
  }
  if (syncInFlight) {
    pendingStrokeSync = true
    return
  }
  syncInFlight = true
  try {
    await drawingsStore.fetchDrawing(id)
    const drawing = drawingsStore.currentDrawing
    if (!drawing) return
    const remote = normalizeStrokeData(drawing.stroke_data, drawing.canvas_width, drawing.canvas_height)
    const remoteSig = strokeSignature(remote)
    if (remoteSig === lastRemoteStrokeSig && !hasLocalOnlyStrokes(strokeData.value, remote)) {
      rememberRemoteIds(remote)
      return
    }
    const merged = mergeStrokeData(strokeData.value, remote, { knownRemoteIds, dirty: dirty.value })
    const mergedSig = strokeSignature(merged)
    const localSig = strokeSignature(strokeData.value)
    rememberRemoteIds(remote)
    lastRemoteStrokeSig = remoteSig
    if (mergedSig !== localSig) {
      strokeData.value = merged
      canvasRef.value?.clearHistory?.()
    }
    dirty.value = hasLocalOnlyStrokes(merged, remote)
  } catch {
    aiError.value = 'Could not sync strokes'
  } finally {
    syncInFlight = false
    if (pendingStrokeSync) {
      pendingStrokeSync = false
      scheduleStrokeSync()
    }
  }
}

function scheduleStrokeSync() {
  if (syncDebounceTimer) clearTimeout(syncDebounceTimer)
  syncDebounceTimer = setTimeout(() => {
    syncDebounceTimer = null
    void syncRemoteStrokes()
  }, 400)
}

function handleRealtimeEvent(event: RealtimeEvent) {
  if (event.topic === 'system' && event.action === 'resync_required') {
    void syncRemoteStrokes()
    return
  }
  if (event.topic !== 'drawing' || event.drawing_id !== activeId()) return
  if (event.action === 'strokes_updated') {
    scheduleStrokeSync()
    return
  }
  if (event.action === 'updated' || event.action === 'moved') {
    void load()
  }
}

watch(
  () => props.drawingId || route.params.id,
  () => {
    void load()
  },
)

// Tablet + landscape drawing: offer more canvas by default when rotating to landscape.
watch(
  [isLandscape, orientation, showExpandButton],
  ([landscape, orient, canExpand]) => {
    if (canExpand && landscape && orient === 'landscape') {
      drawingUi.setFullscreen(true)
    }
  },
)

onMounted(() => {
  window.addEventListener('orientationchange', syncOrientationFromViewport)
  window.addEventListener('resize', syncOrientationFromViewport)
  unsubscribeRealtime = subscribeToRealtimeEvents(handleRealtimeEvent)
  void load()
})

onUnmounted(() => {
  window.removeEventListener('orientationchange', syncOrientationFromViewport)
  window.removeEventListener('resize', syncOrientationFromViewport)
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  if (syncDebounceTimer) clearTimeout(syncDebounceTimer)
  drawingUi.clearFullscreen()
  if (saveTimer) clearTimeout(saveTimer)
  if (dirty.value && strokeData.value) {
    void drawingsStore.saveStrokes(activeId(), strokeData.value, orientation.value)
  }
  drawingsStore.clearCurrentDrawing()
})
</script>

<style scoped>
.drawing-editor-view {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 100%;
  background: var(--bg-primary);
}

.header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-primary);
  flex-shrink: 0;
}

.header-center {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
}

.unsaved-indicator {
  color: var(--accent);
  font-size: 1.5rem;
  line-height: 1;
}

.title-input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 1rem;
  font-weight: 600;
  padding: 0.25rem 0;
}

.title-input:focus {
  outline: none;
}

.ai-error {
  color: #ef4444;
  font-size: 0.85rem;
  margin-top: 0.5rem;
}

.icon-btn {
  background: transparent;
  border: none;
  color: var(--text-secondary);
  padding: 0.4rem 0.6rem;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.875rem;
  width: 40px;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.header-spacer {
  width: 40px;
  flex-shrink: 0;
}

.icon-btn:hover:not(:disabled) {
  background: var(--bg-hover);
}

.loading-state,
.error-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  color: var(--text-muted);
  padding: 2rem;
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

.btn {
  padding: 0.65rem 1rem;
  border-radius: 8px;
  border: none;
  font-weight: 600;
}

.btn-secondary {
  background: var(--bg-tertiary);
  color: var(--text-primary);
}
</style>
