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
      <div class="header-spacer" aria-hidden="true" />
    </header>

    <div v-if="remoteStrokeNotice" class="remote-notice" role="status">
      <span>{{ remoteStrokeNoticeMessage }}</span>
      <button type="button" class="notice-btn" @click="syncRemoteStrokes">Retry sync</button>
      <button type="button" class="notice-btn" @click="remoteStrokeNotice = false">Dismiss</button>
    </div>

    <div v-if="drawingsStore.loading && !strokeData" class="loading-state">
      <div class="spinner"></div>
    </div>

    <div v-else-if="drawingsStore.error && !strokeData" class="error-state">
      <p>{{ drawingsStore.error }}</p>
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
        @undo="canvasRef?.undo()"
        @redo="canvasRef?.redo()"
        @clear="canvasRef?.clear()"
        @zoom-in="zoomBy(1.15)"
        @zoom-out="zoomBy(1 / 1.15)"
        @reset-view="canvasRef?.fitToView()"
      />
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
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DrawingCanvas from '@/components/drawings/DrawingCanvas.vue'
import DrawingToolbar from '@/components/drawings/DrawingToolbar.vue'
import { useDrawingsStore } from '@/stores/drawings'
import type { DrawingTool, StrokeData } from '@/types'
import { normalizeStrokeData } from '@/utils/drawingGeometry'
import { hasLocalOnlyStrokes, mergeStrokeData, strokeIdSet } from '@/utils/mergeStrokeData'
import { useIsTablet } from '@/composables/useMediaQuery'
import { subscribeToRealtimeEvents, type RealtimeEvent } from '@/composables/useRealtimeEvents'

const props = defineProps<{
  embedded?: boolean
  drawingId?: string
}>()

const route = useRoute()
const router = useRouter()
const drawingsStore = useDrawingsStore()
const isTablet = useIsTablet()

const canvasRef = ref<InstanceType<typeof DrawingCanvas> | null>(null)
const strokeData = ref<StrokeData | null>(null)
const title = ref('')
const tool = ref<DrawingTool>('pen')
const color = ref('#111111')
const brushWidth = ref(3)
const zoom = ref(0.5)
const panX = ref(0)
const panY = ref(0)
const showGrid = ref(false)
const dirty = ref(false)
const canUndo = ref(false)
const canRedo = ref(false)
const remoteStrokeNotice = ref(false)
const remoteStrokeNoticeMessage = ref('Could not sync strokes')

let saveTimer: ReturnType<typeof setTimeout> | null = null
let saveInFlight = false
let saveAgain = false
let suppressStrokeEchoUntil = 0
const knownRemoteIds = new Set<string>()
let pendingStrokeSync = false
let syncInFlight = false

const activeId = () => props.drawingId || (route.params.id as string)

function markLocalStrokeSave() {
  suppressStrokeEchoUntil = Date.now() + 6000
  remoteStrokeNotice.value = false
  if (strokeData.value) rememberRemoteIds(strokeData.value)
}

function rememberRemoteIds(data: StrokeData) {
  knownRemoteIds.clear()
  for (const id of strokeIdSet(data)) knownRemoteIds.add(id)
}

async function load() {
  const id = activeId()
  if (!id) return
  await drawingsStore.fetchDrawing(id)
  const drawing = drawingsStore.currentDrawing
  if (!drawing) return
  title.value = drawing.title
  strokeData.value = normalizeStrokeData(drawing.stroke_data, drawing.canvas_width, drawing.canvas_height)
  rememberRemoteIds(strokeData.value)
  dirty.value = false
  await nextTick()
  canvasRef.value?.centerView()
}

async function syncRemoteStrokes() {
  if (Date.now() < suppressStrokeEchoUntil) return
  if (canvasRef.value?.isDrawing?.()) {
    pendingStrokeSync = true
    return
  }
  if (syncInFlight) {
    pendingStrokeSync = true
    return
  }
  const id = activeId()
  if (!id || !strokeData.value) return

  syncInFlight = true
  try {
    await drawingsStore.fetchDrawing(id)
    const drawing = drawingsStore.currentDrawing
    if (!drawing) throw new Error('missing drawing')
    const remote = normalizeStrokeData(drawing.stroke_data, drawing.canvas_width, drawing.canvas_height)
    const merged = mergeStrokeData(strokeData.value, remote, {
      knownRemoteIds,
      dirty: dirty.value,
    })
    rememberRemoteIds(remote)
    title.value = drawing.title
    strokeData.value = merged
    canvasRef.value?.clearHistory?.()
    remoteStrokeNotice.value = false
    dirty.value = hasLocalOnlyStrokes(merged, remote)
  } catch {
    remoteStrokeNoticeMessage.value = 'Could not sync strokes'
    remoteStrokeNotice.value = true
  } finally {
    syncInFlight = false
    if (pendingStrokeSync) {
      pendingStrokeSync = false
      void syncRemoteStrokes()
    }
  }
}

function onStrokeChange() {
  dirty.value = true
  scheduleSave()
  if (pendingStrokeSync) {
    pendingStrokeSync = false
    void syncRemoteStrokes()
  }
}

function onHistoryChange(state: { canUndo: boolean; canRedo: boolean }) {
  canUndo.value = state.canUndo
  canRedo.value = state.canRedo
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  // Longer debounce — phone ink feels jumpy when saves contend with drawing.
  saveTimer = setTimeout(() => {
    void saveNow()
  }, 4000)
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
  markLocalStrokeSave()
  const ok = await drawingsStore.saveStrokes(id, snapshot)
  saveInFlight = false
  if (ok && strokeData.value === snapshot) dirty.value = false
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
  if (props.embedded || isTablet.value) {
    router.push('/drawings')
  } else {
    router.push('/drawings')
  }
}

watch(
  () => props.drawingId || route.params.id,
  () => {
    void load()
  },
)

let unsubscribeRealtime: (() => void) | null = null

function handleRealtimeEvent(event: RealtimeEvent) {
  const id = activeId()
  if (event.topic === 'system' && event.action === 'resync_required') {
    remoteStrokeNoticeMessage.value = 'Connection lag — retry stroke sync'
    remoteStrokeNotice.value = true
    return
  }
  if (event.topic !== 'drawing' || event.drawing_id !== id) return
  if (event.action === 'deleted') return

  if (event.action === 'strokes_updated') {
    if (Date.now() < suppressStrokeEchoUntil) return
    void syncRemoteStrokes()
    return
  }

  if (event.action === 'updated' || event.action === 'moved') {
    if (Date.now() < suppressStrokeEchoUntil) return
    if (dirty.value) return
    void drawingsStore.fetchDrawing(id).then(() => {
      const drawing = drawingsStore.currentDrawing
      if (drawing) title.value = drawing.title
    })
  }
}

onMounted(() => {
  unsubscribeRealtime = subscribeToRealtimeEvents(handleRealtimeEvent)
  void load()
})

onUnmounted(() => {
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  if (saveTimer) clearTimeout(saveTimer)
  if (dirty.value && strokeData.value) {
    void drawingsStore.saveStrokes(activeId(), strokeData.value)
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

.remote-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.75rem;
  background: var(--bg-tertiary);
  border-bottom: 1px solid var(--border-primary);
  color: var(--text-secondary);
  font-size: 0.85rem;
  flex-shrink: 0;
}

.notice-btn {
  background: var(--bg-secondary);
  border: 1px solid var(--border-primary);
  color: var(--text-primary);
  border-radius: 8px;
  padding: 0.25rem 0.55rem;
  font-size: 0.8rem;
}

.notice-btn:disabled {
  opacity: 0.5;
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
