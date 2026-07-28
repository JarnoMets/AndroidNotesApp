import { onMounted, onUnmounted } from 'vue'
import { subscribeToRealtimeEvents, type RealtimeEvent } from '@/composables/useRealtimeEvents'
import { useNotesStore } from '@/stores/notes'
import { useDrawingsStore } from '@/stores/drawings'

/** Debounced tree refresh when notes/drawings change via SSE (e.g. AI edits). */
export function useRealtimeSync() {
  const notesStore = useNotesStore()
  const drawingsStore = useDrawingsStore()
  let unsubscribe: (() => void) | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let pendingNotes = false
  let pendingDrawings = false
  let pendingFull = false

  function schedule() {
    if (timer) return
    timer = setTimeout(async () => {
      timer = null
      if (pendingFull) {
        pendingFull = false
        pendingNotes = false
        pendingDrawings = false
        await Promise.all([notesStore.fetchTree(), drawingsStore.fetchTree()])
        return
      }
      const tasks: Promise<void>[] = []
      if (pendingNotes) tasks.push(notesStore.fetchTree())
      if (pendingDrawings) tasks.push(drawingsStore.fetchTree())
      pendingNotes = false
      pendingDrawings = false
      await Promise.all(tasks)
    }, 250)
  }

  function handleEvent(event: RealtimeEvent) {
    if (event.topic === 'system' && event.action === 'resync_required') {
      pendingFull = true
      schedule()
      return
    }
    if (event.topic === 'note' || event.topic === 'folder') {
      pendingNotes = true
      schedule()
    }
    if (event.topic === 'drawing' && event.action !== 'strokes_updated') {
      pendingDrawings = true
      schedule()
    }
    if (event.topic === 'drawing_folder') {
      pendingDrawings = true
      schedule()
    }
  }

  onMounted(() => {
    unsubscribe = subscribeToRealtimeEvents(handleEvent)
  })

  onUnmounted(() => {
    unsubscribe?.()
    unsubscribe = null
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  })
}
