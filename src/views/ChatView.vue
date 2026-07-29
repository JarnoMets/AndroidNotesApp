<template>
  <div class="chat-view">
    <header class="header safe-area-top">
      <button type="button" class="history-btn" title="Chat history" @click="chat.showHistory = !chat.showHistory">
        ☰
      </button>
      <h1>{{ chat.activeSession?.title || 'AI Chat' }}</h1>
      <button type="button" class="clear-btn" title="New chat" @click="chat.createSession()">+</button>
    </header>

    <div v-if="chat.showHistory" class="history-panel">
      <div class="history-actions">
        <button type="button" @click="chat.createSession()">New chat</button>
        <button v-if="chat.memoryPreview" type="button" @click="chat.clearMemory()">Clear memory</button>
      </div>
      <p v-if="chat.memoryPreview" class="memory-preview">{{ chat.memoryPreview }}</p>
      <div v-if="chat.sessionsLoading" class="history-empty">Loading…</div>
      <ul v-else class="history-list">
        <li
          v-for="session in chat.sessions"
          :key="session.id"
          :class="{ active: session.id === chat.activeSessionId }"
        >
          <button type="button" class="history-item" @click="chat.selectSession(session.id)">
            <span class="history-title">{{ session.title }}</span>
            <span v-if="session.preview" class="history-preview">{{ session.preview }}</span>
          </button>
          <button type="button" class="history-delete" @click="chat.deleteSession(session.id)">×</button>
        </li>
      </ul>
    </div>

    <div v-if="chat.hasContext" class="context-bar">
      <span class="context-label">AI sees:</span>
      <span v-if="chat.context.activeNoteId" class="context-chip">Note {{ shortId(chat.context.activeNoteId) }}</span>
      <span v-if="chat.context.activeDrawingId" class="context-chip">Drawing {{ shortId(chat.context.activeDrawingId) }}</span>
    </div>

    <div ref="messagesEl" class="messages">
      <div v-if="chat.messages.length === 0" class="empty">
        <p>Chats are saved automatically. Open history to continue a previous conversation.</p>
        <button type="button" class="prompt-btn" @click="chat.send('/summarize')">Summarize recent notes</button>
        <button type="button" class="prompt-btn" @click="chat.send('/schedule')">This week's schedule</button>
      </div>
      <div v-for="msg in chat.messages" :key="msg.id" class="message" :class="msg.role">
        <div
          v-if="msg.role === 'assistant' && msg.content"
          class="bubble markdown-body"
          v-html="renderMarkdown(msg.content)"
        />
        <div v-else-if="msg.content" class="bubble">{{ msg.content }}</div>
        <p v-if="msg.error" class="error">{{ msg.error }}</p>
      </div>
      <div v-if="chat.loading" class="message assistant">
        <div class="bubble muted">Thinking…</div>
      </div>
    </div>

    <form class="input-row safe-area-bottom" @submit.prevent="chat.send()">
      <input
        :value="chat.input"
        type="text"
        placeholder="Message or /command"
        :disabled="chat.loading"
        @input="onInput"
      />
      <button type="submit" class="btn btn-primary" :disabled="chat.loading || !chat.input.trim()">Send</button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useChatStore } from '@/stores/chat'
import { markdownToHtml } from '@/utils/chatMarkdown'

const chat = useChatStore()
const route = useRoute()
const router = useRouter()
const messagesEl = ref<HTMLElement | null>(null)
const briefingStarted = ref(false)

function shortId(id: string): string {
  return id.length > 10 ? `${id.slice(0, 8)}…` : id
}

function renderMarkdown(text: string): string {
  return markdownToHtml(text)
}

function onInput(event: Event) {
  chat.setInput((event.target as HTMLInputElement).value)
}

function scrollBottom() {
  nextTick(() => {
    if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight
  })
}

async function maybeStartBriefing() {
  if (route.query.briefing !== 'today' || briefingStarted.value || chat.loading) return
  briefingStarted.value = true
  try {
    await chat.startDailyBriefing()
  } finally {
    const q = { ...route.query }
    delete q.briefing
    await router.replace({ path: '/chat', query: q })
  }
}

watch(() => chat.messages.length, scrollBottom)
watch(() => chat.loading, scrollBottom)
watch(
  () => route.query.briefing,
  () => {
    void maybeStartBriefing()
  },
)

onMounted(async () => {
  await chat.init()
  scrollBottom()
  await maybeStartBriefing()
})
</script>

<style scoped>
.chat-view {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 100%;
  background: var(--bg-primary);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--border-primary);
  background: var(--bg-secondary);
}

.header h1 {
  font-size: 1rem;
  margin: 0;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-btn,
.clear-btn {
  border: 1px solid var(--border-primary);
  background: var(--bg-primary);
  color: var(--text-secondary);
  border-radius: 6px;
  padding: 0.25rem 0.55rem;
  font-size: 0.9rem;
  cursor: pointer;
}

.history-panel {
  border-bottom: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  max-height: 40vh;
  overflow-y: auto;
  padding: 0.5rem;
}

.history-actions {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.history-actions button {
  border: 1px solid var(--border-primary);
  background: var(--bg-primary);
  border-radius: 6px;
  padding: 0.35rem 0.6rem;
  font-size: 0.75rem;
  color: var(--text-primary);
}

.memory-preview {
  margin: 0 0 0.5rem;
  font-size: 0.7rem;
  color: var(--text-muted);
  line-height: 1.35;
  max-height: 3.5em;
  overflow: hidden;
}

.history-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.history-list li {
  display: flex;
  align-items: stretch;
  border-radius: 8px;
  margin-bottom: 0.2rem;
}

.history-list li.active {
  background: color-mix(in srgb, var(--accent) 14%, var(--bg-primary));
}

.history-item {
  flex: 1;
  min-width: 0;
  border: none;
  background: none;
  text-align: left;
  padding: 0.45rem 0.5rem;
  color: var(--text-primary);
}

.history-title {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-preview {
  display: block;
  font-size: 0.7rem;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-delete {
  border: none;
  background: none;
  color: var(--text-muted);
  width: 28px;
  cursor: pointer;
}

.context-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.5rem 1rem;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-primary);
  font-size: 0.8rem;
}

.context-label { color: var(--text-muted); }
.context-chip {
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 14%, var(--bg-primary));
  color: var(--accent);
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.empty {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  color: var(--text-muted);
}

.prompt-btn {
  border: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  color: var(--text-primary);
  text-align: left;
}

.message.user { align-self: flex-end; }
.message.assistant { align-self: flex-start; }

.bubble {
  max-width: 90%;
  padding: 0.65rem 0.85rem;
  border-radius: 12px;
  background: var(--bg-secondary);
  color: var(--text-primary);
  word-break: break-word;
}

.bubble:not(.markdown-body) { white-space: pre-wrap; }
.message.user .bubble {
  background: color-mix(in srgb, var(--accent) 18%, var(--bg-secondary));
}
.bubble.muted { color: var(--text-muted); }
.error { color: #ef4444; font-size: 0.8rem; margin: 0.25rem 0 0; }

.markdown-body :deep(p) { margin: 0.4em 0; }
.markdown-body :deep(ul), .markdown-body :deep(ol) { margin: 0.4em 0; padding-left: 1.4em; }
.markdown-body :deep(code) {
  background: var(--bg-tertiary);
  padding: 0.1em 0.35em;
  border-radius: 4px;
  font-size: 0.9em;
}
.markdown-body :deep(pre) {
  background: var(--bg-tertiary);
  padding: 0.6em 0.75em;
  border-radius: 8px;
  overflow-x: auto;
  font-size: 0.85em;
}

.input-row {
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem;
  border-top: 1px solid var(--border-primary);
  background: var(--bg-secondary);
}

.input-row input {
  flex: 1;
  border: 1px solid var(--border-primary);
  border-radius: 8px;
  padding: 0.55rem 0.75rem;
  background: var(--bg-primary);
  color: var(--text-primary);
}
</style>
