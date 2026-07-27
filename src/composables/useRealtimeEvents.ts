import { getApiUrl } from '@/api'

export interface RealtimeEvent {
  topic: string
  action: string
  board_id?: string | null
  list_id?: string | null
  card_id?: string | null
  run_id?: string | null
  workflow_id?: string | null
  note_id?: string | null
  folder_id?: string | null
  drawing_id?: string | null
  drawing_folder_id?: string | null
  emitted_at?: string
  skipped?: number
}

type Listener = (event: RealtimeEvent) => void

const TOKEN_KEY = 'notes_app_token'
const listeners = new Set<Listener>()

let source: EventSource | null = null
let activeToken: string | null = null
let connectInFlight: Promise<void> | null = null

async function buildStreamUrl(token: string): Promise<string> {
  let base = 'https://notes.jarnomets.com/api'
  try {
    base = await getApiUrl()
  } catch {
    // Fall back to default if Rust state is unavailable
  }
  return `${base.replace(/\/$/, '')}/events/stream?token=${encodeURIComponent(token)}`
}

export function disconnectRealtime() {
  if (source) {
    source.close()
    source = null
  }
  activeToken = null
  connectInFlight = null
}

async function connectRealtime() {
  const token = localStorage.getItem(TOKEN_KEY)

  if (!token || listeners.size === 0) {
    disconnectRealtime()
    return
  }

  if (source && activeToken === token) {
    return
  }

  if (connectInFlight) {
    await connectInFlight
    if (source && activeToken === token) return
  }

  connectInFlight = (async () => {
    disconnectRealtime()
    const url = await buildStreamUrl(token)
    source = new EventSource(url)
    activeToken = token

    source.addEventListener('realtime', (message) => {
      try {
        const parsed = JSON.parse((message as MessageEvent<string>).data) as RealtimeEvent
        listeners.forEach((listener) => listener(parsed))
      } catch (error) {
        console.error('Failed to parse realtime event', error)
      }
    })

    source.onerror = () => {
      if (!localStorage.getItem(TOKEN_KEY)) {
        disconnectRealtime()
      }
    }
  })()

  try {
    await connectInFlight
  } finally {
    connectInFlight = null
  }
}

export function subscribeToRealtimeEvents(listener: Listener) {
  listeners.add(listener)
  void connectRealtime()

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      disconnectRealtime()
    }
  }
}
