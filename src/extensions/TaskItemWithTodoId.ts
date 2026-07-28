import TaskItem from '@tiptap/extension-task-item'
import { renderNestedMarkdownContent, type Editor } from '@tiptap/core'
import { newTodoId } from '@/utils/noteContent'

export { newTodoId } from '@/utils/noteContent'

/**
 * Task items that carry stable `todoId` attrs (synced with web `<!-- todo:uuid -->` comments).
 */
export const TaskItemWithTodoId = TaskItem.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      todoId: {
        default: null as string | null,
        keepOnSplit: false,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-todo-id'),
        renderHTML: (attributes: { todoId?: string | null }) => {
          if (!attributes.todoId) return {}
          return { 'data-todo-id': attributes.todoId }
        },
      },
    }
  },

  parseMarkdown: (token, helpers) => {
    const content = []
    if (token.tokens && token.tokens.length > 0) {
      content.push(helpers.createNode('paragraph', {}, helpers.parseInline(token.tokens)))
    } else if (token.text) {
      content.push(
        helpers.createNode('paragraph', {}, [helpers.createNode('text', { text: token.text })]),
      )
    } else {
      content.push(helpers.createNode('paragraph', {}, []))
    }
    if (token.nestedTokens && token.nestedTokens.length > 0) {
      content.push(...helpers.parseChildren(token.nestedTokens))
    }
    return helpers.createNode(
      'taskItem',
      {
        checked: Boolean(token.checked),
        todoId: typeof token.todoId === 'string' ? token.todoId : null,
      },
      content,
    )
  },

  renderMarkdown: (node, helpers, ctx) => {
    const checkedChar = node.attrs?.checked ? 'x' : ' '
    const todoId = (node.attrs?.todoId as string | null) || 'missing-todo-id'
    const body = renderNestedMarkdownContent(node, helpers, `- [${checkedChar}] `, ctx)
    return `<!-- todo:${todoId} -->\n${body}`
  },
})

/**
 * Assign stable todo ids onto taskItem nodes (from extracted source order, or new UUIDs).
 * Call after markdown load and before serialize so ids don't churn on each getMarkdown().
 */
export function applyTodoIdsToEditor(editor: Editor, ids?: (string | null)[]): void {
  let idx = 0
  const { tr, doc } = editor.state
  let modified = false

  doc.descendants((node, pos) => {
    if (node.type.name !== 'taskItem') return
    const fromList = ids && idx < ids.length ? ids[idx] : null
    idx += 1
    const nextId = fromList || node.attrs.todoId || newTodoId()
    if (node.attrs.todoId !== nextId) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, todoId: nextId })
      modified = true
    }
  })

  if (modified) {
    tr.setMeta('addToHistory', false)
    editor.view.dispatch(tr)
  }
}
