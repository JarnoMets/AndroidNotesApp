<template>
  <div class="chat-view">
    <header class="header safe-area-top">
      <h1>AI Chat</h1>
    </header>

    <div ref="messagesEl" class="messages">
      <div v-if="messages.length === 0" class="empty">
        <p>Ask about your notes, schedule, or boards.</p>
        <button type="button" class="prompt-btn" @click="send('/summarize')">Summarize recent notes</button>
        <button type="button" class="prompt-btn" @click="send('/schedule')">This week's schedule</button>
      </div>
      <div v-for="msg in messages" :key="msg.id" class="message" :class="msg.role">
        <div class="bubble">{{ msg.content }}</div>
        <p v-if="msg.error" class="error">{{ msg.error }}</p>
      </div>
      <div v-if="loading" class="message assistant">
        <div class="bubble muted">Thinking…</div>
      </div>
    </div>

    <form class="input-row safe-area-bottom" @submit.prevent="send()">
      <input v-model="input" type="text" placeholder="Message or /command" :disabled="loading" />
      <button type="submit" class="btn btn-primary" :disabled="loading || !input.trim()">Send</button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import * as api from '@/api'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  error?: string
}

const route = useRoute()
const messages = ref<ChatMessage[]>([])
const input = ref('')
const loading = ref(false)
const messagesEl = ref<HTMLElement | null>(null)

function scrollBottom() {
  nextTick(() => {
    if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight
  })
}

async function send(text?: string) {
  const message = (text ?? input.value).trim()
  if (!message || loading.value) return
  input.value = ''
  messages.value.push({ id: crypto.randomUUID(), role: 'user', content: message })
  scrollBottom()
  loading.value = true
  try {
    const context = api.buildChatContext({
      activeNoteId: route.path.startsWith('/notes/') ? (route.params.id as string) : undefined,
      activeDrawingId: route.path.startsWith('/drawings/') ? (route.params.id as string) : undefined,
    })
    const { task_id } = await api.chatSend(message, context)
    const result = await api.pollChatTask(task_id)
    messages.value.push({ id: crypto.randomUUID(), role: 'assistant', content: result })
  } catch (e) {
    messages.value.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      error: e instanceof Error ? e.message : 'Chat failed',
    })
  } finally {
    loading.value = false
    scrollBottom()
  }
}

onMounted(() => scrollBottom())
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
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--border-primary);
  background: var(--bg-secondary);
}

.header h1 {
  font-size: 1.1rem;
  margin: 0;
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

.message.user {
  align-self: flex-end;
}

.message.assistant {
  align-self: flex-start;
}

.bubble {
  max-width: 90%;
  padding: 0.65rem 0.85rem;
  border-radius: 12px;
  background: var(--bg-secondary);
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.message.user .bubble {
  background: color-mix(in srgb, var(--accent) 18%, var(--bg-secondary));
}

.bubble.muted {
  color: var(--text-muted);
}

.error {
  color: #ef4444;
  font-size: 0.8rem;
  margin: 0.25rem 0 0;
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
