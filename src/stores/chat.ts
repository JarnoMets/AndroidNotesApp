import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import * as api from '@/api'
import type { ChatContext, ChatSessionSummary } from '@/api'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  error?: string
  createdAt: number
}

function draftKey(sessionId: string | null) {
  return sessionId ? `androidnotes_chat_draft_${sessionId}` : 'androidnotes_chat_draft_new'
}

function loadDraft(sessionId: string | null): string {
  try {
    return sessionStorage.getItem(draftKey(sessionId)) ?? ''
  } catch {
    return ''
  }
}

export const useChatStore = defineStore('chat', () => {
  const sessions = ref<ChatSessionSummary[]>([])
  const activeSessionId = ref<string | null>(null)
  const messages = ref<ChatMessage[]>([])
  const input = ref('')
  const loading = ref(false)
  const sessionsLoading = ref(false)
  const context = ref<ChatContext>({})
  const memoryPreview = ref('')
  const showHistory = ref(false)

  const hasContext = computed(
    () => !!(context.value.activeNoteId || context.value.activeDrawingId || context.value.activeBoardId),
  )

  const activeSession = computed(() =>
    sessions.value.find((s) => s.id === activeSessionId.value) ?? null,
  )

  function persistDraft() {
    try {
      sessionStorage.setItem(draftKey(activeSessionId.value), input.value)
    } catch {
      // ignore
    }
  }

  function setInput(value: string) {
    input.value = value
    persistDraft()
  }

  function updateContextFromRoute(route: RouteLocationNormalizedLoaded) {
    if (route.path.startsWith('/notes/') && route.params.id) {
      context.value = { ...context.value, activeNoteId: route.params.id as string }
      return
    }
    if (route.path.startsWith('/drawings/') && route.params.id) {
      context.value = { ...context.value, activeDrawingId: route.params.id as string }
    }
  }

  async function loadSessions() {
    sessionsLoading.value = true
    try {
      sessions.value = await api.chatListSessions()
    } finally {
      sessionsLoading.value = false
    }
  }

  async function loadMemory() {
    try {
      const memory = await api.chatGetMemory()
      memoryPreview.value = memory.content?.trim() ?? ''
    } catch {
      memoryPreview.value = ''
    }
  }

  async function selectSession(sessionId: string) {
    activeSessionId.value = sessionId
    input.value = loadDraft(sessionId)
    const detail = await api.chatGetSession(sessionId)
    messages.value = detail.messages.map((m) => ({
      id: m.id,
      role: m.role as 'user' | 'assistant',
      content: m.content,
      error: m.error ?? undefined,
      createdAt: new Date(m.created_at).getTime(),
    }))
    showHistory.value = false
  }

  async function createSession() {
    const session = await api.chatCreateSession()
    await loadSessions()
    activeSessionId.value = session.id
    messages.value = []
    input.value = ''
    persistDraft()
    showHistory.value = false
    return session.id
  }

  async function deleteSession(sessionId: string) {
    await api.chatDeleteSession(sessionId)
    sessions.value = sessions.value.filter((s) => s.id !== sessionId)
    if (activeSessionId.value === sessionId) {
      activeSessionId.value = sessions.value[0]?.id ?? null
      messages.value = []
      input.value = loadDraft(activeSessionId.value)
      if (activeSessionId.value) {
        await selectSession(activeSessionId.value)
      }
    }
  }

  async function clearMemory() {
    await api.chatClearMemory()
    memoryPreview.value = ''
  }

  async function ensureSession(): Promise<string> {
    if (activeSessionId.value) return activeSessionId.value
    return createSession()
  }

  async function send(text?: string) {
    const message = (text ?? input.value).trim()
    if (!message || loading.value) return

    loading.value = true
    setInput('')

    try {
      const sessionId = await ensureSession()
      const { task_id, session_id } = await api.chatSend(
        message,
        api.buildChatContext({ ...context.value }),
        sessionId,
      )
      activeSessionId.value = session_id

      messages.value.push({
        id: crypto.randomUUID(),
        role: 'user',
        content: message,
        createdAt: Date.now(),
      })

      const result = await api.pollChatTask(task_id)
      messages.value.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: result,
        createdAt: Date.now(),
      })
      await api.chatAppendMessage(session_id, { role: 'assistant', content: result })
      await Promise.all([loadSessions(), loadMemory()])
    } catch (e) {
      messages.value.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: '',
        error: e instanceof Error ? e.message : 'Chat failed',
        createdAt: Date.now(),
      })
    } finally {
      loading.value = false
    }
  }

  async function init() {
    await Promise.all([loadSessions(), loadMemory()])
    if (sessions.value.length > 0 && !activeSessionId.value) {
      await selectSession(sessions.value[0].id)
    }
  }

  return {
    sessions,
    activeSessionId,
    activeSession,
    messages,
    input,
    loading,
    sessionsLoading,
    context,
    memoryPreview,
    showHistory,
    hasContext,
    setInput,
    send,
    createSession,
    selectSession,
    deleteSession,
    clearMemory,
    loadSessions,
    init,
    updateContextFromRoute,
  }
})
