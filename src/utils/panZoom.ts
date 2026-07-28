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

export function fitContentToViewport(
  viewport: HTMLElement,
  contentWidth: number,
  contentHeight: number,
  padding = 32,
): PanZoomState {
  const zoom = clampZoom(
    Math.min(
      (viewport.clientWidth - padding * 2) / Math.max(contentWidth, 1),
      (viewport.clientHeight - padding * 2) / Math.max(contentHeight, 1),
    ),
    0.15,
    2,
  )
  return {
    zoom,
    panX: (viewport.clientWidth - contentWidth * zoom) / 2,
    panY: (viewport.clientHeight - contentHeight * zoom) / 2,
  }
}
