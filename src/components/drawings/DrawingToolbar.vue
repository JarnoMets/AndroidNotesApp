<template>
  <div class="drawing-toolbar">
    <div class="tool-group">
      <button type="button" class="tool-btn" :class="{ active: tool === 'pan' }" title="Pan" @click="emit('update:tool', 'pan')">Pan</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'pen' }" title="Pen" @click="emit('update:tool', 'pen')">Pen</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'highlighter' }" title="Highlighter" @click="emit('update:tool', 'highlighter')">Highlight</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'eraser' }" title="Eraser" @click="emit('update:tool', 'eraser')">Eraser</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'line' }" title="Line" @click="emit('update:tool', 'line')">Line</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'arrow' }" title="Arrow" @click="emit('update:tool', 'arrow')">Arrow</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'rect' }" title="Rectangle" @click="emit('update:tool', 'rect')">Rect</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'ellipse' }" title="Ellipse" @click="emit('update:tool', 'ellipse')">Oval</button>
      <button type="button" class="tool-btn" :class="{ active: tool === 'select' }" title="Select" @click="emit('update:tool', 'select')">Select</button>
    </div>

    <div class="tool-group">
      <label class="tool-label">
        Color
        <input
          type="color"
          :value="color"
          :disabled="tool === 'eraser'"
          @input="emit('update:color', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <div class="tool-group width-group">
        <span class="tool-label-text">Width</span>
        <button
          type="button"
          class="tool-btn width-step"
          title="Decrease width"
          :disabled="width <= MIN_WIDTH"
          @click="changeWidth(-1)"
        >
          −
        </button>
        <span class="width-value">{{ width }}</span>
        <button
          type="button"
          class="tool-btn width-step"
          title="Increase width"
          :disabled="width >= MAX_WIDTH"
          @click="changeWidth(1)"
        >
          +
        </button>
      </div>
    </div>

    <div class="tool-group">
      <button type="button" class="tool-btn" title="Undo" :disabled="!canUndo" @click="emit('undo')">Undo</button>
      <button type="button" class="tool-btn" title="Redo" :disabled="!canRedo" @click="emit('redo')">Redo</button>
      <button type="button" class="tool-btn danger" title="Clear" @click="emit('clear')">Clear</button>
    </div>

    <div class="tool-group">
      <button type="button" class="tool-btn" :class="{ active: showGrid }" title="Grid" @click="emit('update:showGrid', !showGrid)">Grid</button>
      <button type="button" class="tool-btn" title="Zoom out" @click="emit('zoom-out')">-</button>
      <span class="zoom-label">{{ Math.round(zoom * 100) }}%</span>
      <button type="button" class="tool-btn" title="Zoom in" @click="emit('zoom-in')">+</button>
      <button type="button" class="tool-btn" title="Fit" @click="emit('reset-view')">Fit</button>
    </div>

    <div class="tool-group ai-group">
      <button type="button" class="tool-btn" :disabled="converting || beautifying" @click="emit('convert-full')">
        {{ converting ? 'Converting…' : 'To note' }}
      </button>
      <button type="button" class="tool-btn" :disabled="converting || beautifying || !hasSelection" @click="emit('convert-selection')">
        Selection → note
      </button>
      <button type="button" class="tool-btn" :disabled="converting || beautifying" @click="emit('beautify')">
        {{ beautifying ? 'Beautifying…' : 'Beautify' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DrawingTool } from '@/types'

const MIN_WIDTH = 1
const MAX_WIDTH = 48

const props = defineProps<{
  tool: DrawingTool
  color: string
  width: number
  zoom: number
  showGrid: boolean
  canUndo: boolean
  canRedo: boolean
  converting: boolean
  beautifying: boolean
  hasSelection: boolean
}>()

const emit = defineEmits<{
  'update:tool': [tool: DrawingTool]
  'update:color': [color: string]
  'update:width': [width: number]
  'update:showGrid': [show: boolean]
  undo: []
  redo: []
  clear: []
  'zoom-in': []
  'zoom-out': []
  'reset-view': []
  'convert-full': []
  'convert-selection': []
  beautify: []
}>()

function changeWidth(delta: number) {
  const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, props.width + delta))
  emit('update:width', next)
}
</script>

<style scoped>
.drawing-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  flex-shrink: 0;
}

.tool-group {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  flex-wrap: wrap;
}

.ai-group .tool-btn {
  border-color: color-mix(in srgb, var(--accent) 40%, var(--border-primary));
}

.tool-btn {
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--border-primary);
  border-radius: 6px;
  background: var(--bg-tertiary);
  color: var(--text-primary);
  font-size: 0.75rem;
  cursor: pointer;
  min-height: 36px;
}

.tool-btn:hover:not(:disabled) {
  background: var(--bg-hover);
}

.tool-btn.active {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}

.tool-btn.danger:hover:not(:disabled) {
  border-color: #ef4444;
  color: #ef4444;
}

.tool-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.tool-label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.tool-label input[type='color'] {
  width: 1.75rem;
  height: 1.5rem;
  padding: 0;
  border: 1px solid var(--border-primary);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}

.tool-label input[type='range'] {
  width: 4.5rem;
}

.width-group {
  gap: 0.25rem;
}

.tool-label-text {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.width-step {
  min-width: 2rem;
  padding: 0.4rem 0.5rem;
}

.width-value,
.zoom-label {
  min-width: 2.5rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
  text-align: center;
}
</style>
