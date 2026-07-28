/**
 * Helpers for Notes API content: Markdown (canonical) with legacy HTML detection.
 */

export function newTodoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

/** TipTap / rich-text HTML previously saved by this app. */
export function looksLikeHtml(content: string): boolean {
  const t = content.trim()
  if (!t.startsWith('<')) return false
  return /^<(p|h[1-6]|ul|ol|div|blockquote|pre|table|span|strong|em)\b/i.test(t)
}

/**
 * Extract todo ids in document order from web-style:
 *   <!-- todo:uuid -->
 *   - [ ] Task
 */
export function extractTodoIdsInOrder(markdown: string): (string | null)[] {
  const ids: (string | null)[] = []
  const lines = markdown.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*- \[[ xX]\] /.test(lines[i])) continue
    const prev = i > 0 ? lines[i - 1] : ''
    const m = prev.match(/<!--\s*todo:([^\s]+?)\s*-->/)
    ids.push(m ? m[1] : null)
  }
  return ids
}

/**
 * Strip leading todo HTML comments so TipTap's task-list tokenizer sees clean `- [ ]` lines.
 * Ids are re-applied after parse via applyTodoIdsToEditor.
 */
export function stripTodoComments(markdown: string): string {
  return markdown
    .split('\n')
    .filter((line) => !/^\s*<!--\s*todo:[^\s]+?\s*-->\s*$/.test(line))
    .join('\n')
}
