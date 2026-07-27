import type { CropRect, DrawingStroke, StrokeData, StrokePoint } from '@/types'

export const CANVAS_EXPAND_MARGIN = 240
export const CANVAS_EXPAND_STEP = 1024
export const DEFAULT_INFINITE_SIZE = 8192
export const GRID_MINOR = 24
export const GRID_MAJOR = 120

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export function emptyStrokeData(
  width = DEFAULT_INFINITE_SIZE,
  height = DEFAULT_INFINITE_SIZE,
  background = 'transparent',
  infinite = true,
): StrokeData {
  return {
    version: 1,
    width,
    height,
    background,
    strokes: [],
    infinite,
  }
}

export function normalizeStrokeData(raw: unknown, fallbackWidth = 1920, fallbackHeight = 1080): StrokeData {
  if (!raw || typeof raw !== 'object') {
    return emptyStrokeData(fallbackWidth, fallbackHeight)
  }
  const obj = raw as Record<string, unknown>
  const strokes = Array.isArray(obj.strokes) ? (obj.strokes as DrawingStroke[]) : []
  return {
    version: 1,
    width: typeof obj.width === 'number' ? obj.width : fallbackWidth,
    height: typeof obj.height === 'number' ? obj.height : fallbackHeight,
    background: typeof obj.background === 'string' ? obj.background : '#ffffff',
    strokes,
    infinite: obj.infinite === true,
  }
}

export function strokeBounds(strokes: DrawingStroke[]): Bounds | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const stroke of strokes) {
    for (const [x, y] of stroke.points) {
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }

  if (!Number.isFinite(minX)) return null
  return { minX, minY, maxX, maxY }
}

export function contentBounds(data: StrokeData, padding = 80): Bounds {
  const fromStrokes = strokeBounds(data.strokes)
  if (!fromStrokes) {
    const cx = data.width / 2
    const cy = data.height / 2
    return { minX: cx - 400, minY: cy - 300, maxX: cx + 400, maxY: cy + 300 }
  }
  return {
    minX: fromStrokes.minX - padding,
    minY: fromStrokes.minY - padding,
    maxX: fromStrokes.maxX + padding,
    maxY: fromStrokes.maxY + padding,
  }
}

export function boundsToCrop(bounds: Bounds): CropRect {
  return {
    x: bounds.minX,
    y: bounds.minY,
    width: Math.max(1, bounds.maxX - bounds.minX),
    height: Math.max(1, bounds.maxY - bounds.minY),
  }
}

export function shiftStrokes(strokes: DrawingStroke[], dx: number, dy: number): DrawingStroke[] {
  if (!dx && !dy) return strokes
  return strokes.map((stroke) => ({
    ...stroke,
    points: stroke.points.map(([x, y, pressure]) => [x + dx, y + dy, pressure] as StrokePoint),
  }))
}

export function ensureCanvasFitsPoint(
  data: StrokeData,
  x: number,
  y: number,
): { data: StrokeData; dx: number; dy: number } {
  let { width, height, strokes } = data
  let shiftX = 0
  let shiftY = 0

  if (x < CANVAS_EXPAND_MARGIN) {
    shiftX = CANVAS_EXPAND_STEP
    width += CANVAS_EXPAND_STEP
  }
  if (y < CANVAS_EXPAND_MARGIN) {
    shiftY = CANVAS_EXPAND_STEP
    height += CANVAS_EXPAND_STEP
  }
  if (x > width - CANVAS_EXPAND_MARGIN) {
    width += CANVAS_EXPAND_STEP
  }
  if (y > height - CANVAS_EXPAND_MARGIN) {
    height += CANVAS_EXPAND_STEP
  }

  if (shiftX || shiftY) {
    strokes = shiftStrokes(strokes, shiftX, shiftY)
    return { data: { ...data, width, height, strokes }, dx: shiftX, dy: shiftY }
  }
  if (width !== data.width || height !== data.height) {
    return { data: { ...data, width, height }, dx: 0, dy: 0 }
  }
  return { data, dx: 0, dy: 0 }
}

export function isShapeTool(tool: string): tool is 'line' | 'arrow' | 'rect' | 'ellipse' {
  return tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'ellipse'
}
