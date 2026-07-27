import type { CropRect, DrawingStroke, StrokeData } from '@/types'
import { GRID_MAJOR, GRID_MINOR, isShapeTool } from '@/utils/drawingGeometry'

export function drawWorldGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clip?: { x: number; y: number; w: number; h: number },
) {
  const minor = GRID_MINOR
  const major = GRID_MAJOR
  const majorEvery = major / minor

  const minX = clip ? Math.max(0, Math.floor(clip.x / minor) * minor) : 0
  const minY = clip ? Math.max(0, Math.floor(clip.y / minor) * minor) : 0
  const maxX = clip ? Math.min(width, Math.ceil((clip.x + clip.w) / minor) * minor) : width
  const maxY = clip ? Math.min(height, Math.ceil((clip.y + clip.h) / minor) * minor) : height

  ctx.save()

  for (let x = minX; x <= maxX; x += minor) {
    const isMajor = Math.round(x / minor) % majorEvery === 0
    ctx.strokeStyle = isMajor ? 'rgba(120, 130, 150, 0.35)' : 'rgba(120, 130, 150, 0.18)'
    ctx.lineWidth = isMajor ? 1 : 0.5
    ctx.beginPath()
    ctx.moveTo(x, minY)
    ctx.lineTo(x, maxY)
    ctx.stroke()
  }

  for (let y = minY; y <= maxY; y += minor) {
    const isMajor = Math.round(y / minor) % majorEvery === 0
    ctx.strokeStyle = isMajor ? 'rgba(120, 130, 150, 0.35)' : 'rgba(120, 130, 150, 0.18)'
    ctx.lineWidth = isMajor ? 1 : 0.5
    ctx.beginPath()
    ctx.moveTo(minX, y)
    ctx.lineTo(maxX, y)
    ctx.stroke()
  }

  ctx.restore()
}

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: DrawingStroke) {
  if (stroke.points.length === 0) return

  if (isShapeTool(stroke.tool) && stroke.points.length >= 2) {
    drawShapeStroke(ctx, stroke)
    return
  }

  ctx.save()
  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.strokeStyle = 'rgba(0,0,0,1)'
  } else if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'source-over'
    ctx.strokeStyle = stroke.color
    ctx.globalAlpha = 0.35
  } else {
    ctx.globalCompositeOperation = 'source-over'
    ctx.strokeStyle = stroke.color
    ctx.globalAlpha = 1
  }

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (stroke.points.length === 1) {
    const [x, y, pressure = 0.5] = stroke.points[0]
    const r = (stroke.width * pressure) / 2
    ctx.beginPath()
    ctx.arc(x, y, Math.max(r, 0.5), 0, Math.PI * 2)
    ctx.fillStyle = ctx.strokeStyle
    ctx.fill()
    ctx.restore()
    return
  }

  ctx.beginPath()
  const [x0, y0] = stroke.points[0]
  ctx.moveTo(x0, y0)
  for (let i = 1; i < stroke.points.length; i++) {
    const [x, y, pressure = 0.5] = stroke.points[i]
    ctx.lineWidth = Math.max(stroke.width * pressure, 0.5)
    ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
}

function drawShapeStroke(ctx: CanvasRenderingContext2D, stroke: DrawingStroke) {
  const [start, end] = [stroke.points[0], stroke.points[stroke.points.length - 1]]
  const [x0, y0] = start
  const [x1, y1] = end
  const x = Math.min(x0, x1)
  const y = Math.min(y0, y1)
  const w = Math.abs(x1 - x0)
  const h = Math.abs(y1 - y0)

  ctx.save()
  ctx.strokeStyle = stroke.color
  ctx.lineWidth = stroke.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.35 : 1

  if (stroke.tool === 'line') {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
  } else if (stroke.tool === 'arrow') {
    drawArrowHead(ctx, x0, y0, x1, y1, stroke.width)
  } else if (stroke.tool === 'rect') {
    ctx.strokeRect(x, y, w, h)
  } else if (stroke.tool === 'ellipse') {
    ctx.beginPath()
    ctx.ellipse(x + w / 2, y + h / 2, Math.max(w / 2, 0.5), Math.max(h / 2, 0.5), 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 0.5) return

  const angle = Math.atan2(dy, dx)
  const headLen = Math.max(width * 3.5, 10)
  const headHalf = Math.PI / 7
  // Stop the shaft just before the tip so it doesn't poke through the head.
  const shaftEnd = Math.max(len - headLen * 0.85, 0)
  const sx = x0 + Math.cos(angle) * shaftEnd
  const sy = y0 + Math.sin(angle) * shaftEnd

  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(sx, sy)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x1 - headLen * Math.cos(angle - headHalf), y1 - headLen * Math.sin(angle - headHalf))
  ctx.lineTo(x1 - headLen * Math.cos(angle + headHalf), y1 - headLen * Math.sin(angle + headHalf))
  ctx.closePath()
  ctx.fillStyle = ctx.strokeStyle
  ctx.fill()
}

export function drawSelection(ctx: CanvasRenderingContext2D, rect: CropRect) {
  const { x, y, width, height } = rect
  ctx.save()
  ctx.strokeStyle = '#2563eb'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 4])
  ctx.strokeRect(x, y, width, height)
  ctx.fillStyle = 'rgba(37, 99, 235, 0.08)'
  ctx.fillRect(x, y, width, height)
  ctx.restore()
}

export function paintStrokeSurface(
  ctx: CanvasRenderingContext2D,
  data: StrokeData,
  strokes: DrawingStroke[],
  preview: DrawingStroke | null,
  selection: CropRect | null,
  options?: { showGrid?: boolean },
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)

  const bg = data.infinite ? '#ffffff' : data.background || '#ffffff'
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)

  if (options?.showGrid) {
    // Full-page grids on huge infinite canvases (8k²) are too expensive on mobile.
    // Only paint a band around existing ink (or the center) instead of every cell.
    const maxFull = 2048
    if (ctx.canvas.width <= maxFull && ctx.canvas.height <= maxFull) {
      drawWorldGrid(ctx, ctx.canvas.width, ctx.canvas.height)
    } else {
      const bounds = strokes.length
        ? (() => {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
            for (const s of strokes) {
              for (const [x, y] of s.points) {
                minX = Math.min(minX, x)
                minY = Math.min(minY, y)
                maxX = Math.max(maxX, x)
                maxY = Math.max(maxY, y)
              }
            }
            if (!Number.isFinite(minX)) return null
            return { x: minX - 400, y: minY - 400, w: maxX - minX + 800, h: maxY - minY + 800 }
          })()
        : { x: ctx.canvas.width / 2 - 800, y: ctx.canvas.height / 2 - 600, w: 1600, h: 1200 }
      if (bounds) drawWorldGrid(ctx, ctx.canvas.width, ctx.canvas.height, bounds)
    }
  }

  for (const stroke of strokes) {
    drawStroke(ctx, stroke)
  }
  if (preview) drawStroke(ctx, preview)
  if (selection) drawSelection(ctx, selection)
}
