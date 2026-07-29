import { invoke } from '@tauri-apps/api/core'
import type {
  AuthResponse,
  Note,
  NoteWithAttachments,
  NoteFolder,
  NotesTree,
  Drawing,
  DrawingFolder,
  DrawingsTree,
  StrokeData,
  UserSettingsResponse,
  UpdateSettingsRequest,
  DailyOverview,
  AggregatedCalendarItem,
  CalendarEvent,
  CalendarEventData,
} from '@/types'

// Auth API
export async function login(email: string, password: string): Promise<AuthResponse> {
  return invoke('login', { email, password })
}

export async function register(email: string, password: string, name: string): Promise<AuthResponse> {
  return invoke('register', { email, password, name })
}

export async function googleAuth(idToken: string): Promise<AuthResponse> {
  return invoke('google_auth', { idToken })
}

export async function getGoogleAuthUrl(): Promise<string> {
  return invoke('get_google_auth_url')
}

export async function googleAuthCode(code: string): Promise<AuthResponse> {
  return invoke('google_auth_code', { code })
}

export async function setAuthToken(token: string): Promise<void> {
  return invoke('set_auth_token', { token })
}

export async function clearAuthToken(): Promise<void> {
  return invoke('clear_auth_token')
}

// Notes API
export async function getNotesTree(): Promise<NotesTree> {
  return invoke('get_notes_tree')
}

export async function getNote(id: string): Promise<NoteWithAttachments> {
  return invoke('get_note', { id })
}

export async function createNote(
  title: string,
  folderId?: string | null,
  content?: string,
  description?: string
): Promise<Note> {
  return invoke('create_note', { title, folderId, content, description })
}

export async function updateNote(
  id: string,
  title?: string,
  folderId?: string | null,
  content?: string,
  description?: string,
  position?: number,
  isImportant?: boolean
): Promise<Note> {
  return invoke('update_note', { id, title, folderId, content, description, position, isImportant })
}

export async function deleteNote(id: string): Promise<void> {
  return invoke('delete_note', { id })
}

export async function moveNote(id: string, folderId: string | null, position: number): Promise<Note> {
  return invoke('move_note', { id, folderId, position })
}

// Folders API
export async function createFolder(name: string, parentId?: string | null): Promise<NoteFolder> {
  return invoke('create_folder', { name, parentId })
}

export async function updateFolder(
  id: string,
  name?: string,
  parentId?: string | null,
  position?: number,
  isImportant?: boolean
): Promise<NoteFolder> {
  return invoke('update_folder', { id, name, parentId, position, isImportant })
}

export async function deleteFolder(id: string): Promise<void> {
  return invoke('delete_folder', { id })
}

export async function moveFolder(id: string, parentId: string | null, position: number): Promise<NoteFolder> {
  return invoke('move_folder', { id, parentId, position })
}

// Drawings API
export async function getDrawingsTree(): Promise<DrawingsTree> {
  return invoke('get_drawings_tree')
}

export async function getDrawing(id: string): Promise<Drawing> {
  return invoke('get_drawing', { id })
}

export async function createDrawing(
  title: string,
  folderId?: string | null,
  description?: string,
  orientation?: string,
): Promise<Drawing> {
  return invoke('create_drawing', { title, folderId, description, orientation })
}

export async function updateDrawing(
  id: string,
  title?: string,
  folderId?: string | null,
  description?: string,
  position?: number,
  isImportant?: boolean
): Promise<Drawing> {
  return invoke('update_drawing', { id, title, folderId, description, position, isImportant })
}

export async function deleteDrawing(id: string): Promise<void> {
  return invoke('delete_drawing', { id })
}

export async function updateDrawingStrokes(
  id: string,
  strokeData: StrokeData,
  canvasWidth?: number,
  canvasHeight?: number,
  orientation?: string,
): Promise<Drawing> {
  return invoke('update_drawing_strokes', {
    id,
    strokeData,
    canvasWidth,
    canvasHeight,
    orientation,
  })
}

export async function createDrawingFolder(name: string, parentId?: string | null): Promise<DrawingFolder> {
  return invoke('create_drawing_folder', { name, parentId })
}

export async function updateDrawingFolder(
  id: string,
  name?: string,
  parentId?: string | null,
  position?: number,
  isImportant?: boolean
): Promise<DrawingFolder> {
  return invoke('update_drawing_folder', { id, name, parentId, position, isImportant })
}

export async function deleteDrawingFolder(id: string): Promise<void> {
  return invoke('delete_drawing_folder', { id })
}

// Settings API
export async function setApiUrl(url: string): Promise<void> {
  localStorage.setItem('notes_api_url', url)
  return invoke('set_api_url', { url })
}

export async function getApiUrl(): Promise<string> {
  const url = await invoke<string>('get_api_url')
  localStorage.setItem('notes_api_url', url)
  return url
}

// Server user settings
export async function getSettings(): Promise<UserSettingsResponse> {
  return invoke('get_settings')
}

export async function updateSettings(body: UpdateSettingsRequest): Promise<UserSettingsResponse> {
  return invoke('update_settings', { body })
}

// Overview
export async function getDailyOverview(date?: string): Promise<DailyOverview> {
  return invoke('get_daily_overview', { date: date ?? null })
}

export async function regenerateDailyOverview(date?: string): Promise<DailyOverview> {
  return invoke('regenerate_daily_overview', { date: date ?? null })
}

// Calendar
export async function getCalendarAggregate(
  from?: string,
  to?: string,
): Promise<AggregatedCalendarItem[]> {
  return invoke('get_calendar_aggregate', { from: from ?? null, to: to ?? null })
}

export async function getCalendarEvent(id: string): Promise<CalendarEvent> {
  return invoke('get_calendar_event', { id })
}

export async function createCalendarEvent(body: CalendarEventData): Promise<CalendarEvent> {
  return invoke('create_calendar_event', { body })
}

export async function updateCalendarEvent(
  id: string,
  body: Partial<CalendarEventData>,
): Promise<CalendarEvent> {
  return invoke('update_calendar_event', { id, body })
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  return invoke('delete_calendar_event', { id })
}

// AI / Chat API
export interface ChatContext {
  activeNoteId?: string
  activeBoardId?: string
  activeDrawingId?: string
  clientNow?: string
  timezone?: string
}

export function buildChatContext(base: ChatContext = {}): ChatContext {
  return {
    ...base,
    clientNow: new Date().toISOString(),
    timezone: base.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  }
}

export async function chatSend(
  message: string,
  context?: ChatContext | null,
  sessionId?: string | null,
): Promise<{ task_id: string; session_id: string }> {
  return invoke('chat_send', { message, context: context ?? null, sessionId: sessionId ?? null })
}

export async function chatPollTask(taskId: string): Promise<{
  status: string
  result?: string | null
  error?: string | null
}> {
  return invoke('chat_poll_task', { taskId })
}

export interface ChatSessionSummary {
  id: string
  title: string
  updated_at: string
  message_count: number
  preview?: string | null
}

export interface ChatSessionDetail {
  id: string
  title: string
  messages: Array<{
    id: string
    role: string
    content: string
    display_text?: string | null
    error?: string | null
    created_at: string
  }>
}

export async function chatListSessions(): Promise<ChatSessionSummary[]> {
  return invoke('chat_list_sessions')
}

export async function chatCreateSession(): Promise<{ id: string; title: string }> {
  return invoke('chat_create_session')
}

export async function chatGetSession(sessionId: string): Promise<ChatSessionDetail> {
  return invoke('chat_get_session', { sessionId })
}

export async function chatDeleteSession(sessionId: string): Promise<void> {
  return invoke('chat_delete_session', { sessionId })
}

export async function chatAppendMessage(
  sessionId: string,
  body: { role: string; content: string; displayText?: string; error?: string },
): Promise<void> {
  await invoke('chat_append_message', {
    sessionId,
    role: body.role,
    content: body.content,
    displayText: body.displayText,
    error: body.error,
  })
}

export async function chatGetMemory(): Promise<{ content: string }> {
  return invoke('chat_get_memory')
}

export async function chatClearMemory(): Promise<void> {
  return invoke('chat_clear_memory')
}

export async function pollChatTask(taskId: string, timeoutMs = 300000): Promise<string> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const task = await chatPollTask(taskId)
    if (task.status === 'completed' && task.result) return task.result
    if (task.error || task.status === 'failed' || task.status === 'terminated') {
      throw new Error(task.error || 'AI task failed')
    }
    await new Promise((r) => setTimeout(r, 1500))
  }
  throw new Error('AI task timed out')
}

export async function convertDrawingToNote(
  id: string,
  imageBase64?: string | null,
  useStoredPreview = false,
): Promise<{ task_id: string }> {
  return invoke('convert_drawing_to_note', {
    id,
    imageBase64: imageBase64 ?? null,
    useStoredPreview,
  })
}

export async function beautifyDrawing(
  id: string,
  imageBase64?: string | null,
  useStoredPreview = false,
  canvasWidth?: number,
  canvasHeight?: number,
): Promise<{ task_id: string }> {
  return invoke('beautify_drawing', {
    id,
    imageBase64: imageBase64 ?? null,
    useStoredPreview,
    canvasWidth,
    canvasHeight,
  })
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}
