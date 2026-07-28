<template>
  <div class="mermaid-viewer" :class="{ 'is-expanded': expanded }">
    <div class="mermaid-toolbar">
      <button type="button" class="mv-btn" title="Zoom out" @click="zoomBy(0.85)">−</button>
      <span class="mv-zoom">{{ Math.round(state.zoom * 100) }}%</span>
      <button type="button" class="mv-btn" title="Zoom in" @click="zoomBy(1.15)">+</button>
      <button type="button" class="mv-btn" title="Fit diagram" @click="fit">Fit</button>
      <button type="button" class="mv-btn" title="Reset view" @click="resetView">100%</button>
      <button type="button" class="mv-btn" :title="expanded ? 'Collapse' : 'Expand'" @click="expanded = !expanded">
        {{ expanded ? 'Collapse' : 'Expand' }}
      </button>
    </div>
    <div
      ref="viewportRef"
      class="mermaid-viewport"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel.prevent="onWheel"
    >
      <div ref="contentRef" class="mermaid-content" v-html="svgHtml" />
    </div>
    <p v-if="error" class="mermaid-error">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import mermaid from 'mermaid'
import { fitContentToViewport, zoomAtPoint, type PanZoomState } from '@/utils/panZoom'
import { sanitizeMermaidSource } from '@/utils/mermaidSanitize'

const props = defineProps<{
  source: string
}>()

const viewportRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)
const svgHtml = ref('')
const error = ref<string | null>(null)
const expanded = ref(false)
const state = reactive<PanZoomState>({ zoom: 1, panX: 0, panY: 0 })

let panning = false
let panStartX = 0
let panStartY = 0
let panOriginX = 0
let panOriginY = 0
let mermaidReady = false

function ensureMermaid() {
  if (mermaidReady) return
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'strict' })
  mermaidReady = true
}

function applyTransform() {
  const content = contentRef.value
  if (!content) return
  content.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`
  content.style.transformOrigin = '0 0'
}

async function renderSource() {
  error.value = null
  svgHtml.value = ''
  const source = props.source.trim()
  if (!source) return

  ensureMermaid()
  try {
    const id = `mermaid-${crypto.randomUUID()}`
    const safeSource = sanitizeMermaidSource(source)
    const { svg } = await mermaid.render(id, safeSource)
    svgHtml.value = svg
    await nextTick()
    fit()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
}

function fit() {
  const viewport = viewportRef.value
  const content = contentRef.value
  if (!viewport || !content) return
  const svg = content.querySelector('svg')
  const width = svg ? Number(svg.getAttribute('width')) || svg.getBoundingClientRect().width : 640
  const height = svg ? Number(svg.getAttribute('height')) || svg.getBoundingClientRect().height : 360
  const next = fitContentToViewport(viewport, width, height, 24)
  state.zoom = next.zoom
  state.panX = next.panX
  state.panY = next.panY
  applyTransform()
}

function resetView() {
  state.zoom = 1
  state.panX = 24
  state.panY = 24
  applyTransform()
}

function zoomBy(factor: number) {
  const viewport = viewportRef.value
  if (!viewport) return
  const rect = viewport.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const next = zoomAtPoint(state, cx, cy, rect, factor)
  state.zoom = next.zoom
  state.panX = next.panX
  state.panY = next.panY
  applyTransform()
}

function onWheel(event: WheelEvent) {
  const viewport = viewportRef.value
  if (!viewport) return
  const factor = event.deltaY < 0 ? 1.1 : 0.9
  const next = zoomAtPoint(state, event.clientX, event.clientY, viewport.getBoundingClientRect(), factor)
  state.zoom = next.zoom
  state.panX = next.panX
  state.panY = next.panY
  applyTransform()
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 && event.button !== 1) return
  panning = true
  panStartX = event.clientX
  panStartY = event.clientY
  panOriginX = state.panX
  panOriginY = state.panY
  viewportRef.value?.setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!panning) return
  state.panX = panOriginX + (event.clientX - panStartX)
  state.panY = panOriginY + (event.clientY - panStartY)
  applyTransform()
}

function onPointerUp(event: PointerEvent) {
  if (!panning) return
  panning = false
  if (viewportRef.value?.hasPointerCapture(event.pointerId)) {
    viewportRef.value.releasePointerCapture(event.pointerId)
  }
}

watch(() => props.source, () => {
  void renderSource()
})

onMounted(() => {
  void renderSource()
})

onUnmounted(() => {
  panning = false
})
</script>

<style scoped>
.mermaid-viewer {
  border: 1px solid var(--border-primary);
  border-radius: 8px;
  background: var(--bg-secondary);
  margin: 0.75rem 0;
  overflow: hidden;
}

.mermaid-viewer.is-expanded .mermaid-viewport {
  height: min(70vh, 720px);
}

.mermaid-toolbar {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.5rem;
  border-bottom: 1px solid var(--border-primary);
  background: var(--bg-tertiary);
}

.mv-btn {
  padding: 0.2rem 0.5rem;
  border: 1px solid var(--border-primary);
  border-radius: 4px;
  background: var(--bg-primary);
  color: var(--text-primary);
  font-size: 0.75rem;
  cursor: pointer;
}

.mv-btn:hover {
  background: var(--bg-hover);
}

.mv-zoom {
  min-width: 3rem;
  text-align: center;
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.mermaid-viewport {
  position: relative;
  height: 280px;
  overflow: hidden;
  cursor: grab;
  background:
    radial-gradient(circle at 1px 1px, var(--border-primary) 1px, transparent 0) 0 0 / 20px 20px;
  touch-action: none;
}

.mermaid-viewport:active {
  cursor: grabbing;
}

.mermaid-content {
  position: absolute;
  top: 0;
  left: 0;
  will-change: transform;
}

.mermaid-content :deep(svg) {
  display: block;
  max-width: none;
}

.mermaid-error {
  margin: 0;
  padding: 0.5rem 0.75rem;
  color: #ef4444;
  font-size: 0.8rem;
}
</style>
