export interface PanZoomState {
  zoom: number
  panX: number
  panY: number
}

export function clampZoom(zoom: number, min = 0.15, max = 6): number {
  return Math.min(max, Math.max(min, zoom))
}

export function zoomAtPoint(
  state: PanZoomState,
  clientX: number,
  clientY: number,
  rect: DOMRect,
  factor: number,
  limits?: { minZoom?: number; maxZoom?: number },
): PanZoomState {
  const zoom = clampZoom(state.zoom * factor, limits?.minZoom, limits?.maxZoom)
  const localX = clientX - rect.left
  const localY = clientY - rect.top
  const worldX = (localX - state.panX) / state.zoom
  const worldY = (localY - state.panY) / state.zoom
  return {
    zoom,
    panX: localX - worldX * zoom,
    panY: localY - worldY * zoom,
  }
}
