import type { DrawingStroke, StrokeData } from '@/types'

export interface MergeStrokeOptions {
  /** Stroke ids last known to exist on the server for this drawing. */
  knownRemoteIds?: ReadonlySet<string>
  /** When true, keep local background (user may have changed page style). */
  dirty?: boolean
}

/**
 * ID-based stroke merge for multi-device sync.
 * Paint order follows remote, then appends unsaved local-only strokes.
 */
export function mergeStrokeData(
  local: StrokeData,
  remote: StrokeData,
  opts: MergeStrokeOptions = {},
): StrokeData {
  const known = opts.knownRemoteIds ?? new Set<string>()
  const merged: DrawingStroke[] = []
  const used = new Set<string>()

  for (const stroke of remote.strokes) {
    merged.push(stroke)
    used.add(stroke.id)
  }

  for (const stroke of local.strokes) {
    if (used.has(stroke.id)) continue
    // Previously saved elsewhere then removed remotely → drop.
    if (known.has(stroke.id)) continue
    // Never known as saved → keep unsaved local ink.
    merged.push(stroke)
  }

  return {
    version: 1,
    width: Math.max(local.width, remote.width),
    height: Math.max(local.height, remote.height),
    background: opts.dirty ? local.background : remote.background,
    strokes: merged,
    infinite: Boolean(local.infinite || remote.infinite) || undefined,
  }
}

export function strokeIdSet(data: StrokeData): Set<string> {
  return new Set(data.strokes.map((s) => s.id))
}

export function hasLocalOnlyStrokes(local: StrokeData, remote: StrokeData): boolean {
  const remoteIds = strokeIdSet(remote)
  return local.strokes.some((s) => !remoteIds.has(s.id))
}
