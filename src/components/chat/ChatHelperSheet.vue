<template>
  <div v-if="visible" class="sheet-backdrop" @click.self="$emit('close')">
    <div class="sheet">
      <header class="sheet-header">
        <h2>AI helper</h2>
        <div class="sheet-actions">
          <button type="button" class="text-btn" @click="chat.createSession()">New</button>
          <button type="button" class="text-btn" @click="$emit('close')">Close</button>
        </div>
      </header>

      <div v-if="entityLabel || chat.hasContext" class="context-bar">
        <span v-if="entityLabel" class="context-chip">{{ entityLabel }}</span>
        <span v-else-if="chat.context.activeNoteId" class="context-chip">
          Note {{ shortId(chat.context.activeNoteId) }}
        </span>
      </div>

      <div ref="messagesEl" class="messages">
        <div v-if="chat.messages.length === 0" class="empty">
          <p>Ask about this note.</p>
          <button type="button" class="prompt-btn" @click="chat.send('Summarize this note')">
            Summarize this note
          </button>
          <button type="button" class="prompt-btn" @click="chat.send('Suggest improvements')">
            Suggest improvements
          </button>
        </div>
        <div
          v-for="msg in chat.messages"
          :key="msg.id"
          class="message"
          :class="msg.role"
        >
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

      <form class="input-row" @submit.prevent="chat.send()">
        <input
          :value="chat.input"
          type="text"
          placeholder="Ask AI…"
          :disabled="chat.loading"
          @input="onInput"
        />
        <button type="submit" class="send-btn" :disabled="chat.loading || !chat.input.trim()">
          Send
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useChatStore } from '@/stores/chat'
import { markdownToHtml } from '@/utils/chatMarkdown'

const props = defineProps<{
  visible: boolean
  entityLabel?: string
}>()

defineEmits<{
  close: []
}>()

const chat = useChatStore()
const messagesEl = ref<HTMLElement | null>(null)
const initialized = ref(false)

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

async function ensureReady() {
  if (!initialized.value) {
    await chat.init()
    initialized.value = true
  }
}

watch(
  () => props.visible,
  async (visible) => {
    if (visible) {
      await ensureReady()
      scrollBottom()
    }
  },
)

watch(
  () => [chat.messages.length, chat.loading],
  () => scrollBottom(),
)

onMounted(async () => {
  if (props.visible) {
    await ensureReady()
    scrollBottom()
  }
})
</script>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 80;
  display: flex;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  height: min(75vh, 640px);
  display: flex;
  flex-direction: column;
  background: var(--bg-primary);
  border-radius: 1rem 1rem 0 0;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.sheet-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid var(--border-primary);
}

.sheet-header h2 {
  margin: 0;
  font-size: 1.05rem;
}

.sheet-actions {
  display: flex;
  gap: 0.5rem;
}

.text-btn {
  border: none;
  background: none;
  color: var(--accent);
  cursor: pointer;
  font-size: 0.85rem;
}

.context-bar {
  display: flex;
  gap: 0.35rem;
  padding: 0.45rem 1rem;
  border-bottom: 1px solid var(--border-primary);
}

.context-chip {
  font-size: 0.7rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  background: var(--bg-secondary);
  color: var(--text-muted);
  border: 1px solid var(--border-primary);
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 0.75rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  min-height: 0;
}

.empty {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  color: var(--text-muted);
  font-size: 0.85rem;
}

.prompt-btn {
  text-align: left;
  border: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  color: var(--text-primary);
  border-radius: 8px;
  padding: 0.5rem 0.65rem;
  cursor: pointer;
  font-size: 0.85rem;
}

.message {
  display: flex;
  flex-direction: column;
}

.message.user {
  align-items: flex-end;
}

.message.assistant {
  align-items: flex-start;
}

.bubble {
  padding: 0.5rem 0.65rem;
  border-radius: 10px;
  font-size: 0.85rem;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-word;
  max-width: 92%;
}

.message.user .bubble {
  background: var(--accent);
  color: #fff;
}

.message.assistant .bubble {
  background: var(--bg-secondary);
  color: var(--text-primary);
  border: 1px solid var(--border-primary);
}

.bubble.muted {
  color: var(--text-muted);
  font-style: italic;
}

.error {
  margin: 0.25rem 0 0;
  color: #ef4444;
  font-size: 0.75rem;
}

.input-row {
  display: flex;
  gap: 0.4rem;
  padding: 0.65rem 1rem;
  border-top: 1px solid var(--border-primary);
}

.input-row input {
  flex: 1;
  border: 1px solid var(--border-primary);
  background: var(--bg-secondary);
  color: var(--text-primary);
  border-radius: 8px;
  padding: 0.55rem 0.65rem;
  font-size: 0.9rem;
}

.send-btn {
  border: none;
  background: var(--accent);
  color: #fff;
  border-radius: 8px;
  padding: 0.55rem 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.markdown-body :deep(p) {
  margin: 0 0 0.4rem;
}

.markdown-body :deep(p:last-child) {
  margin-bottom: 0;
}
</style>
