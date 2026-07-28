export type DrawingOrientation = 'portrait' | 'landscape'

/** Viewport aspect at draw time — not the infinite canvas size. */
export function viewportOrientation(): DrawingOrientation {
  return window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait'
}

export function normalizeOrientation(value: unknown): DrawingOrientation {
  return value === 'landscape' ? 'landscape' : 'portrait'
}
