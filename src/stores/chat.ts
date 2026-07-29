import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import * as api from '@/api'
import type { ChatContext, ChatSessionSummary } from '@/api'
import { useSettingsStore } from '@/stores/settings'
import type { AggregatedCalendarItem } from '@/types'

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

  function setEntityContext(patch: Partial<ChatContext>) {
    context.value = { ...context.value, ...patch }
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
      const settings = useSettingsStore()
      const { task_id, session_id } = await api.chatSend(
        message,
        api.buildChatContext({
          ...context.value,
          timezone: settings.effectiveTimezone,
        }),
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

  /** Open a fresh chat and send today's schedule/overview as context. */
  async function startDailyBriefing() {
    const settings = useSettingsStore()
    if (!settings.loaded) {
      try {
        await settings.load()
      } catch {
        // continue
      }
    }
    const tz = settings.effectiveTimezone
    const date = (() => {
      try {
        return new Intl.DateTimeFormat('en-CA', {
          timeZone: tz,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date())
      } catch {
        const d = new Date()
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      }
    })()

    let overviewText = ''
    let agendaLines: string[] = []
    try {
      const [overview, items] = await Promise.all([
        api.getDailyOverview(date).catch(() => null),
        api.getCalendarAggregate(date, date).catch(() => [] as AggregatedCalendarItem[]),
      ])
      if (overview?.content?.trim()) overviewText = overview.content.trim()
      agendaLines = (Array.isArray(items) ? items : []).map((i) => {
        const when = i.all_day ? 'all-day' : i.time || ''
        return `- [${i.kind}] ${when ? `${when} ` : ''}${i.title}`
      })
    } catch {
      // still start a chat
    }

    const prompt = [
      `Brief me on today (${date}) and help me plan. Use calendar tools if you need fresher data.`,
      overviewText ? `\nCached daily overview:\n${overviewText}` : '',
      agendaLines.length ? `\nSchedule snapshot:\n${agendaLines.join('\n')}` : '\n(No schedule items loaded.)',
    ]
      .filter(Boolean)
      .join('\n')

    await createSession()
    await send(prompt)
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
    setEntityContext,
    startDailyBriefing,
  }
})
