<template>
  <div
    ref="viewportRef"
    class="drawing-viewport"
    :class="{ panning: panning || spaceHeld || pinchActive }"
    @wheel.prevent="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @lostpointercapture="onLostCapture"
    @auxclick.prevent
  >
    <canvas ref="canvasRef" class="drawing-canvas" />
  </div>
</template>

<script setup lang="ts">
/**
 * Viewport-sized canvas renderer.
 * Stroke data stays in world coordinates; we never allocate the full 8k² bitmap.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { CropRect, DrawingStroke, DrawingTool, StrokeData, StrokeKind, StrokePoint } from '@/types'
import {
  emptyStrokeData,
  normalizeStrokeData,
  boundsToCrop,
  contentBounds,
  ensureCanvasFitsPoint,
  isShapeTool,
  GRID_MINOR,
  GRID_MAJOR,
} from '@/utils/drawingGeometry'
import { drawStroke, drawSelection } from '@/utils/canvasDraw'
import { clampZoom, zoomAtPoint } from '@/utils/panZoom'

function newId(): string {
  return crypto.randomUUID()
}

const props = defineProps<{
  modelValue: StrokeData | Record<string, unknown>
  tool: DrawingTool
  color: string
  width: number
  zoom: number
  panX: number
  panY: number
  showGrid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [data: StrokeData]
  'update:zoom': [zoom: number]
  'update:panX': [x: number]
  'update:panY': [y: number]
  change: []
  'history-change': [state: { canUndo: boolean; canRedo: boolean }]
  'selection-change': [active: boolean]
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const viewportRef = ref<HTMLDivElement | null>(null)

const strokeData = ref<StrokeData>(emptyStrokeData())
const undoStack = ref<DrawingStroke[][]>([])
const redoStack = ref<DrawingStroke[][]>([])

let drawing = false
let currentStroke: DrawingStroke | null = null
let spaceHeld = false
let panning = false
let panStartX = 0
let panStartY = 0
let panOriginX = 0
let panOriginY = 0
let selecting = false
let selectionStart: StrokePoint | null = null
const selectionRect = ref<CropRect | null>(null)
let ignoreNextModelSync = false
let raf = 0
let needsPaint = false
let layerDirty = true
let resizeObserver: ResizeObserver | null = null
let cssW = 1
let cssH = 1
let dpr = 1
/** Offscreen buffer of committed strokes in screen space (rebuilt on pan/zoom/resize). */
let layerCanvas: HTMLCanvasElement | null = null
/** Stroke ids already baked into `layerCanvas` (document order). */
let layeredStrokeIds: string[] = []
const MIN_POINT_DIST_CSS = 2.5

/** Active pointers for multi-touch pan/zoom. */
const activePointers = new Map<number, { x: number; y: number }>()
let pinchActive = false
let pinchStartDist = 0
let pinchStartZoom = 1
let pinchStartWorldX = 0
let pinchStartWorldY = 0

const canUndo = computed(() => undoStack.value.length > 0)
const canRedo = computed(() => redoStack.value.length > 0)
const showGrid = computed(() => props.showGrid === true)

const cursor = computed(() => {
  if (spaceHeld || panning || pinchActive || props.tool === 'pan') return 'grab'
  if (props.tool === 'select') return 'crosshair'
  if (props.tool === 'eraser') return 'cell'
  return 'crosshair'
})

watch(cursor, (value) => {
  const viewport = viewportRef.value
  if (viewport) viewport.style.cursor = value
})

watch(
  () => props.modelValue,
  (value) => {
    if (ignoreNextModelSync) {
      ignoreNextModelSync = false
      return
    }
    if (drawing) return
    const next = normalizeStrokeData(value)
    strokeData.value = next
    // Append-only remote/local updates: paint new strokes only — keep grid/layer.
    if (!isAppendOnlyUpdate(next.strokes)) {
      layerDirty = true
    }
    schedulePaint()
  },
  { immediate: true },
)

watch(
  () => [props.zoom, props.panX, props.panY, showGrid.value] as const,
  () => {
    layerDirty = true
    schedulePaint()
  },
)

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  const viewport = viewportRef.value
  if (viewport) {
    resizeObserver = new ResizeObserver(() => resizeCanvas())
    resizeObserver.observe(viewport)
  }
  resizeCanvas()
  schedulePaint()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  resizeObserver?.disconnect()
  if (raf) cancelAnimationFrame(raf)
})

function pushHistory() {
  undoStack.value.push(strokeData.value.strokes.map((s) => ({ ...s, points: [...s.points] })))
  if (undoStack.value.length > 50) undoStack.value.shift()
  redoStack.value = []
  emitHistory()
}

function emitHistory() {
  emit('history-change', {
    canUndo: undoStack.value.length > 0,
    canRedo: redoStack.value.length > 0,
  })
}

function commit() {
  ignoreNextModelSync = true
  emit('update:modelValue', {
    ...strokeData.value,
    strokes: strokeData.value.strokes.map((s) => ({ ...s, points: [...s.points] })),
  })
  emit('change')
  emitHistory()
}

function emitDimensionsIfChanged(prev: StrokeData) {
  if (prev.width !== strokeData.value.width || prev.height !== strokeData.value.height) {
    ignoreNextModelSync = true
    emit('update:modelValue', {
      ...strokeData.value,
      strokes: strokeData.value.strokes.map((s) => ({ ...s, points: [...s.points] })),
    })
  }
}

function resizeCanvas() {
  const viewport = viewportRef.value
  const canvas = canvasRef.value
  if (!viewport || !canvas) return
  cssW = Math.max(1, viewport.clientWidth)
  cssH = Math.max(1, viewport.clientHeight)
  // Cap DPR — high-density phones burn fill-rate redrawing ink.
  dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  const bw = Math.round(cssW * dpr)
  const bh = Math.round(cssH * dpr)
  canvas.width = bw
  canvas.height = bh
  canvas.style.width = `${cssW}px`
  canvas.style.height = `${cssH}px`
  if (!layerCanvas) layerCanvas = document.createElement('canvas')
  layerCanvas.width = bw
  layerCanvas.height = bh
  layerDirty = true
  schedulePaint()
}

function schedulePaint() {
  needsPaint = true
  if (raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    if (!needsPaint) return
    needsPaint = false
    paint()
  })
}

function visibleWorldRect() {
  const left = -props.panX / props.zoom
  const top = -props.panY / props.zoom
  const width = cssW / props.zoom
  const height = cssH / props.zoom
  return { left, top, right: left + width, bottom: top + height, width, height }
}

function strokeMaybeVisible(stroke: DrawingStroke, view: ReturnType<typeof visibleWorldRect>): boolean {
  if (stroke.points.length === 0) return false
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of stroke.points) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  const pad = stroke.width * 2
  return !(
    maxX + pad < view.left ||
    minX - pad > view.right ||
    maxY + pad < view.top ||
    minY - pad > view.bottom
  )
}

function paintGrid(ctx: CanvasRenderingContext2D, view: ReturnType<typeof visibleWorldRect>) {
  const minor = GRID_MINOR
  const major = GRID_MAJOR
  const majorEvery = major / minor
  const minX = Math.floor(view.left / minor) * minor
  const minY = Math.floor(view.top / minor) * minor
  const maxX = Math.ceil(view.right / minor) * minor
  const maxY = Math.ceil(view.bottom / minor) * minor

  ctx.save()
  for (let x = minX; x <= maxX; x += minor) {
    const isMajor = Math.round(x / minor) % majorEvery === 0
    ctx.strokeStyle = isMajor ? 'rgba(120, 130, 150, 0.35)' : 'rgba(120, 130, 150, 0.18)'
    ctx.lineWidth = (isMajor ? 1 : 0.5) / props.zoom
    ctx.beginPath()
    ctx.moveTo(x, minY)
    ctx.lineTo(x, maxY)
    ctx.stroke()
  }
  for (let y = minY; y <= maxY; y += minor) {
    const isMajor = Math.round(y / minor) % majorEvery === 0
    ctx.strokeStyle = isMajor ? 'rgba(120, 130, 150, 0.35)' : 'rgba(120, 130, 150, 0.18)'
    ctx.lineWidth = (isMajor ? 1 : 0.5) / props.zoom
    ctx.beginPath()
    ctx.moveTo(minX, y)
    ctx.lineTo(maxX, y)
    ctx.stroke()
  }
  ctx.restore()
}

/** True when `strokes` extends the already-layered prefix (no removals/reorders). */
function isAppendOnlyUpdate(strokes: DrawingStroke[]): boolean {
  if (!layerCanvas || layerDirty) return false
  if (layeredStrokeIds.length > strokes.length) return false
  for (let i = 0; i < layeredStrokeIds.length; i++) {
    if (strokes[i]?.id !== layeredStrokeIds[i]) return false
  }
  return true
}

/** Paint only strokes not yet on the layer — does not touch the grid. */
function appendStrokesToLayer(strokes: DrawingStroke[]) {
  if (!layerCanvas || strokes.length === 0) return
  const ctx = layerCanvas.getContext('2d')
  if (!ctx) return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.save()
  ctx.translate(props.panX, props.panY)
  ctx.scale(props.zoom, props.zoom)
  const view = visibleWorldRect()
  for (const stroke of strokes) {
    if (strokeMaybeVisible(stroke, view)) drawStroke(ctx, stroke)
    layeredStrokeIds.push(stroke.id)
  }
  ctx.restore()
}

function flushAppendedStrokes() {
  if (layerDirty || !layerCanvas) return
  const strokes = strokeData.value.strokes
  if (!isAppendOnlyUpdate(strokes)) {
    layerDirty = true
    return
  }
  if (strokes.length > layeredStrokeIds.length) {
    appendStrokesToLayer(strokes.slice(layeredStrokeIds.length))
  }
}

function rebuildLayer() {
  if (!layerCanvas) {
    layerCanvas = document.createElement('canvas')
    layerCanvas.width = Math.round(cssW * dpr)
    layerCanvas.height = Math.round(cssH * dpr)
  }
  const ctx = layerCanvas.getContext('2d')
  if (!ctx) return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)

  const bg = strokeData.value.infinite ? '#ffffff' : strokeData.value.background || '#ffffff'
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, cssW, cssH)

  ctx.save()
  ctx.translate(props.panX, props.panY)
  ctx.scale(props.zoom, props.zoom)

  const view = visibleWorldRect()
  if (showGrid.value) paintGrid(ctx, view)

  layeredStrokeIds = []
  for (const stroke of strokeData.value.strokes) {
    if (strokeMaybeVisible(stroke, view)) drawStroke(ctx, stroke)
    layeredStrokeIds.push(stroke.id)
  }
  ctx.restore()
  layerDirty = false
}

function paint() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  if (layerDirty || !layerCanvas) {
    rebuildLayer()
  } else {
    flushAppendedStrokes()
    if (layerDirty) rebuildLayer()
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (layerCanvas) {
    ctx.clearRect(0, 0, cssW, cssH)
    ctx.drawImage(layerCanvas, 0, 0, cssW, cssH)
  }

  if (currentStroke || selectionRect.value) {
    ctx.save()
    ctx.translate(props.panX, props.panY)
    ctx.scale(props.zoom, props.zoom)
    if (currentStroke) drawStroke(ctx, currentStroke)
    if (selectionRect.value) drawSelection(ctx, selectionRect.value)
    ctx.restore()
  }
}

function worldPoint(event: PointerEvent): StrokePoint {
  const viewport = viewportRef.value!
  const rect = viewport.getBoundingClientRect()
  const x = (event.clientX - rect.left - props.panX) / props.zoom
  const y = (event.clientY - rect.top - props.panY) / props.zoom
  const pressure = event.pressure > 0 ? event.pressure : 0.5
  return [x, y, pressure]
}

function preparePoint(event: PointerEvent): StrokePoint {
  let point = worldPoint(event)
  const prev = strokeData.value
  const fitted = ensureCanvasFitsPoint(strokeData.value, point[0], point[1])
  if (fitted.data !== strokeData.value) {
    strokeData.value = fitted.data
    layerDirty = true
    emitDimensionsIfChanged(prev)
    point = [point[0] + fitted.dx, point[1] + fitted.dy, point[2]]
    if (fitted.dx || fitted.dy) {
      emit('update:panX', props.panX + fitted.dx * props.zoom)
      emit('update:panY', props.panY + fitted.dy * props.zoom)
    }
  }
  return point
}

function isPanGesture(event?: PointerEvent): boolean {
  if (spaceHeld || props.tool === 'pan') return true
  if (event && (event.button === 1 || (event.buttons & 4) !== 0)) return true
  return false
}

function cancelInProgressInk() {
  if (drawing) {
    drawing = false
    currentStroke = null
    // Drop the history snapshot taken at stroke start.
    undoStack.value.pop()
    emitHistory()
    schedulePaint()
  }
  if (selecting) {
    selecting = false
    selectionStart = null
    selectionRect.value = null
    schedulePaint()
  }
  if (panning) {
    panning = false
    syncPanClass()
  }
}

function pinchMetrics() {
  const pts = [...activePointers.values()]
  if (pts.length < 2) return null
  const [a, b] = pts
  return {
    midX: (a.x + b.x) / 2,
    midY: (a.y + b.y) / 2,
    dist: Math.hypot(b.x - a.x, b.y - a.y),
  }
}

function syncPanClass() {
  viewportRef.value?.classList.toggle('panning', panning || pinchActive || spaceHeld)
  if (viewportRef.value) {
    viewportRef.value.style.cursor =
      panning || pinchActive || spaceHeld || props.tool === 'pan'
        ? panning || pinchActive
          ? 'grabbing'
          : 'grab'
        : props.tool === 'select'
          ? 'crosshair'
          : props.tool === 'eraser'
            ? 'cell'
            : 'crosshair'
  }
}

function beginPinch() {
  const m = pinchMetrics()
  if (!m || m.dist < 8) return
  cancelInProgressInk()
  const viewport = viewportRef.value
  if (!viewport) return
  const rect = viewport.getBoundingClientRect()
  const localX = m.midX - rect.left
  const localY = m.midY - rect.top
  pinchActive = true
  pinchStartDist = m.dist
  pinchStartZoom = props.zoom
  pinchStartWorldX = (localX - props.panX) / props.zoom
  pinchStartWorldY = (localY - props.panY) / props.zoom
  syncPanClass()
}

function updatePinch() {
  if (!pinchActive) return
  const m = pinchMetrics()
  const viewport = viewportRef.value
  if (!m || !viewport || pinchStartDist < 8) return
  const rect = viewport.getBoundingClientRect()
  const localX = m.midX - rect.left
  const localY = m.midY - rect.top
  const zoom = clampZoom(pinchStartZoom * (m.dist / pinchStartDist), 0.08, 8)
  emit('update:zoom', zoom)
  emit('update:panX', localX - pinchStartWorldX * zoom)
  emit('update:panY', localY - pinchStartWorldY * zoom)
}

function endPinch() {
  pinchActive = false
  syncPanClass()
}

function startPan(event: PointerEvent) {
  panning = true
  panStartX = event.clientX
  panStartY = event.clientY
  panOriginX = props.panX
  panOriginY = props.panY
  syncPanClass()
}

function movePan(event: PointerEvent) {
  emit('update:panX', panOriginX + (event.clientX - panStartX))
  emit('update:panY', panOriginY + (event.clientY - panStartY))
}

function endPan(_event?: PointerEvent) {
  panning = false
  syncPanClass()
}

function onPointerDown(event: PointerEvent) {
  // Middle mouse: block autoscroll; touch: keep WebView from scrolling.
  if (event.button === 1 || event.pointerType === 'touch') {
    event.preventDefault()
  }

  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  viewportRef.value?.setPointerCapture(event.pointerId)

  if (activePointers.size >= 2) {
    beginPinch()
    return
  }

  if (event.button === 1 || isPanGesture(event) || props.tool === 'pan') {
    startPan(event)
    return
  }
  if (event.button !== 0) return

  if (props.tool === 'select') {
    selecting = true
    selectionStart = preparePoint(event)
    selectionRect.value = { x: selectionStart[0], y: selectionStart[1], width: 0, height: 0 }
    schedulePaint()
    return
  }

  pushHistory()
  drawing = true
  const point = preparePoint(event)
  currentStroke = {
    id: newId(),
    tool: props.tool as StrokeKind,
    color: props.color,
    width: props.width,
    points: [point],
  }
  schedulePaint()
}

function shouldKeepPoint(prev: StrokePoint | undefined, next: StrokePoint): boolean {
  if (!prev) return true
  const minWorld = MIN_POINT_DIST_CSS / Math.max(props.zoom, 0.01)
  const dx = next[0] - prev[0]
  const dy = next[1] - prev[1]
  return dx * dx + dy * dy >= minWorld * minWorld
}

function onPointerMove(event: PointerEvent) {
  if (activePointers.has(event.pointerId)) {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  if (pinchActive || activePointers.size >= 2) {
    if (!pinchActive && activePointers.size >= 2) beginPinch()
    updatePinch()
    return
  }

  if (panning) {
    movePan(event)
    return
  }
  if (selecting && selectionStart) {
    const point = worldPoint(event)
    selectionRect.value = {
      x: Math.min(selectionStart[0], point[0]),
      y: Math.min(selectionStart[1], point[1]),
      width: Math.abs(point[0] - selectionStart[0]),
      height: Math.abs(point[1] - selectionStart[1]),
    }
    schedulePaint()
    return
  }
  if (!drawing || !currentStroke) return

  if (isShapeTool(currentStroke.tool)) {
    currentStroke.points = [currentStroke.points[0], preparePoint(event)]
  } else {
    const point = preparePoint(event)
    const prev = currentStroke.points[currentStroke.points.length - 1]
    if (!shouldKeepPoint(prev, point)) return
    currentStroke.points.push(point)
  }
  schedulePaint()
}

function onPointerUp(event: PointerEvent) {
  activePointers.delete(event.pointerId)
  releaseCapture(event)

  if (pinchActive) {
    if (activePointers.size < 2) endPinch()
    return
  }

  if (panning) {
    endPan(event)
    return
  }
  if (selecting) {
    selecting = false
    selectionStart = null
    if (selectionRect.value && (selectionRect.value.width < 4 || selectionRect.value.height < 4)) {
      selectionRect.value = null
    }
    schedulePaint()
    emitSelectionChange()
    return
  }
  if (!drawing || !currentStroke) return

  drawing = false
  strokeData.value = {
    ...strokeData.value,
    strokes: [...strokeData.value.strokes, currentStroke],
  }
  currentStroke = null
  // Append the finished stroke onto the existing layer (no grid rebuild).
  schedulePaint()
  commit()
}

function onLostCapture(event: PointerEvent) {
  activePointers.delete(event.pointerId)
  if (pinchActive && activePointers.size < 2) endPinch()
}

function releaseCapture(event: PointerEvent) {
  const viewport = viewportRef.value
  if (viewport?.hasPointerCapture(event.pointerId)) {
    viewport.releasePointerCapture(event.pointerId)
  }
}

function onWheel(event: WheelEvent) {
  const viewport = viewportRef.value
  if (!viewport) return
  const factor = event.deltaY < 0 ? 1.1 : 0.9
  const next = zoomAtPoint(
    { zoom: props.zoom, panX: props.panX, panY: props.panY },
    event.clientX,
    event.clientY,
    viewport.getBoundingClientRect(),
    factor,
    { minZoom: 0.08, maxZoom: 8 },
  )
  emit('update:zoom', next.zoom)
  emit('update:panX', next.panX)
  emit('update:panY', next.panY)
}

function onKeyDown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return

  if (event.code === 'Space' && !spaceHeld) {
    event.preventDefault()
    spaceHeld = true
    syncPanClass()
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
    event.preventDefault()
    undo()
  }
  if (
    ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') ||
    ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'z')
  ) {
    event.preventDefault()
    redo()
  }
}

function onKeyUp(event: KeyboardEvent) {
  if (event.code === 'Space') {
    spaceHeld = false
    syncPanClass()
  }
}

function undo() {
  const previous = undoStack.value.pop()
  if (!previous) return
  redoStack.value.push(strokeData.value.strokes.map((s) => ({ ...s, points: [...s.points] })))
  strokeData.value = { ...strokeData.value, strokes: previous }
  layerDirty = true
  schedulePaint()
  commit()
}

function redo() {
  const next = redoStack.value.pop()
  if (!next) return
  undoStack.value.push(strokeData.value.strokes.map((s) => ({ ...s, points: [...s.points] })))
  strokeData.value = { ...strokeData.value, strokes: next }
  layerDirty = true
  schedulePaint()
  commit()
}

function clear() {
  if (strokeData.value.strokes.length === 0) return
  pushHistory()
  strokeData.value = { ...strokeData.value, strokes: [] }
  layerDirty = true
  schedulePaint()
  commit()
}

function clearHistory() {
  undoStack.value = []
  redoStack.value = []
  emitHistory()
}

function isDrawing() {
  return drawing
}

function exportPreviewBlob(region?: CropRect | null): Promise<Blob | null> {
  const crop = region && region.width >= 1 && region.height >= 1
    ? region
    : strokeData.value.strokes.length > 0
      ? boundsToCrop(contentBounds(strokeData.value))
      : { x: 0, y: 0, width: Math.min(strokeData.value.width, 1920), height: Math.min(strokeData.value.height, 1080) }

  const w = Math.max(1, Math.round(crop.width))
  const h = Math.max(1, Math.round(crop.height))
  const off = document.createElement('canvas')
  off.width = w
  off.height = h
  const ctx = off.getContext('2d')
  if (!ctx) return Promise.resolve(null)

  ctx.fillStyle = strokeData.value.infinite ? '#ffffff' : strokeData.value.background || '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.translate(-crop.x, -crop.y)
  for (const stroke of strokeData.value.strokes) drawStroke(ctx, stroke)

  return new Promise((resolve) => {
    off.toBlob((blob) => resolve(blob), 'image/png')
  })
}

function exportSelectionBlob(): Promise<Blob | null> {
  return exportPreviewBlob(selectionRect.value)
}

function clearSelection() {
  selectionRect.value = null
  schedulePaint()
  emitSelectionChange()
}

function hasSelection(): boolean {
  const rect = selectionRect.value
  return !!rect && rect.width >= 4 && rect.height >= 4
}

function emitSelectionChange() {
  const rect = selectionRect.value
  emit('selection-change', !!rect && rect.width >= 4 && rect.height >= 4)
}

function fitToView() {
  const viewport = viewportRef.value
  if (!viewport) return
  const bounds = contentBounds(strokeData.value, 120)
  const contentW = bounds.maxX - bounds.minX
  const contentH = bounds.maxY - bounds.minY
  const pad = 48
  const zoom = clampZoom(
    Math.min(
      (viewport.clientWidth - pad) / Math.max(contentW, 200),
      (viewport.clientHeight - pad) / Math.max(contentH, 200),
    ),
    0.08,
    2,
  )
  emit('update:zoom', zoom)
  emit('update:panX', (viewport.clientWidth - contentW * zoom) / 2 - bounds.minX * zoom)
  emit('update:panY', (viewport.clientHeight - contentH * zoom) / 2 - bounds.minY * zoom)
}

function centerView() {
  const viewport = viewportRef.value
  if (!viewport) return
  const z = 0.75
  emit('update:zoom', z)
  emit('update:panX', viewport.clientWidth / 2 - (strokeData.value.width * z) / 2)
  emit('update:panY', viewport.clientHeight / 2 - (strokeData.value.height * z) / 2)
}

defineExpose({
  undo,
  redo,
  clear,
  clearHistory,
  isDrawing,
  canUndo,
  canRedo,
  exportPreviewBlob,
  exportSelectionBlob,
  clearSelection,
  hasSelection,
  fitToView,
  centerView,
  redraw: schedulePaint,
})
</script>

<style scoped>
.drawing-viewport {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: var(--bg-tertiary, #e8eaed);
  touch-action: none;
}

.drawing-viewport.panning {
  cursor: grabbing !important;
}

.drawing-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
