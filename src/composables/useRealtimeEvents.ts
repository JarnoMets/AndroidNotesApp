export interface RealtimeEvent {
  topic: string
  action: string
  board_id?: string | null
  card_id?: string | null
  drawing_id?: string | null
  drawing_folder_id?: string | null
  note_id?: string | null
  folder_id?: string | null
  graph_id?: string | null
  graph_folder_id?: string | null
  emitted_at?: string
}

type Listener = (event: RealtimeEvent) => void

const listeners = new Set<Listener>()

let source: EventSource | null = null
let activeToken: string | null = null

function buildStreamUrl(token: string) {
  const base = localStorage.getItem('notes_api_url') || 'https://notes.jarnomets.com/api'
  const normalized = base.replace(/\/$/, '')
  return `${normalized}/events/stream?token=${encodeURIComponent(token)}`
}

function disconnectRealtime() {
  if (source) {
    source.close()
    source = null
  }
  activeToken = null
}

function connectRealtime() {
  const token = localStorage.getItem('notes_app_token')
  if (!token || listeners.size === 0) {
    disconnectRealtime()
    return
  }
  if (source && activeToken === token) return
  disconnectRealtime()
  source = new EventSource(buildStreamUrl(token))
  activeToken = token
  source.addEventListener('realtime', (message) => {
    try {
      const parsed = JSON.parse((message as MessageEvent<string>).data) as RealtimeEvent
      listeners.forEach((listener) => listener(parsed))
    } catch {
      // ignore malformed events
    }
  })
}

export function subscribeToRealtimeEvents(listener: Listener): () => void {
  listeners.add(listener)
  connectRealtime()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) disconnectRealtime()
  }
}
