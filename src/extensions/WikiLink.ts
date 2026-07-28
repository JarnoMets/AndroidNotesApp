import { Mark, mergeAttributes } from '@tiptap/core'

export type WikiLinkType = 'note' | 'board' | 'graph' | 'card' | 'drawing' | 'attachment'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    wikiLink: {
      setWikiLink: (attrs: { type: WikiLinkType; id: string }) => ReturnType
      unsetWikiLink: () => ReturnType
    }
  }
}

const WIKI_TYPED =
  /^\[\[(note|board|graph|card|drawing|attachment):([^|\]]+)(?:\|([^\]]*))?\]\]/i

/**
 * Notes-style wikilinks: [[note:id|Title]], [[drawing:id|Title]], etc.
 */
export const WikiLink = Mark.create({
  name: 'wikiLink',

  priority: 1000,

  inclusive: false,

  addAttributes() {
    return {
      type: {
        default: 'note',
        parseHTML: (el) => el.getAttribute('data-wiki-type') || 'note',
        renderHTML: (attrs) => ({ 'data-wiki-type': attrs.type }),
      },
      id: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-wiki-id') || '',
        renderHTML: (attrs) => ({ 'data-wiki-id': attrs.id }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'a[data-wiki-type][data-wiki-id]',
      },
      {
        tag: 'span[data-wiki-type][data-wiki-id]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'a',
      mergeAttributes(HTMLAttributes, {
        href: '#',
        class: 'wiki-link',
      }),
      0,
    ]
  },

  addCommands() {
    return {
      setWikiLink:
        (attrs) =>
        ({ commands }) =>
          commands.setMark(this.name, attrs),
      unsetWikiLink:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    }
  },

  markdownTokenName: 'wikiLink',

  parseMarkdown: (token, helpers) => {
    const type = String(token.wikiType || 'note').toLowerCase()
    const id = String(token.wikiId || '').trim()
    const label = String(token.text || id).trim() || id
    return helpers.applyMark(
      'wikiLink',
      [{ type: 'text', text: label }],
      { type, id },
    )
  },

  renderMarkdown: (node, helpers) => {
    const type = (node.attrs?.type as string) || 'note'
    const id = (node.attrs?.id as string) || ''
    const label = helpers.renderChildren(node.content || []) || id
    if (!id) return label
    return label && label !== id ? `[[${type}:${id}|${label}]]` : `[[${type}:${id}|${id}]]`
  },

  markdownTokenizer: {
    name: 'wikiLink',
    level: 'inline',
    start(src: string) {
      const idx = src.indexOf('[[')
      return idx
    },
    tokenize(src: string) {
      const match = WIKI_TYPED.exec(src)
      if (!match) return undefined
      const type = match[1].toLowerCase()
      const id = match[2].trim()
      const label = (match[3] || id).trim()
      return {
        type: 'wikiLink',
        raw: match[0],
        text: label,
        wikiType: type,
        wikiId: id,
      }
    },
  },
})
