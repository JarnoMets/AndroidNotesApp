import { marked } from 'marked'

marked.setOptions({
  gfm: true,
  breaks: true,
})

const WIKI_TYPED =
  /\[\[(note|drawing):([^|\]]+)(?:\|([^\]]*))?\]\]/gi

export function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function wikiToHtml(type: string, id: string, label: string): string {
  const safeId = escapeHtml(id.trim())
  const safeLabel = escapeHtml(label.trim() || id.trim())
  const handler =
    type === 'note'
      ? `window.__openNote?.('${safeId}'); return false`
      : `window.__openDrawing?.('${safeId}'); return false`
  return `<a href="javascript:void(0)" class="md-link md-${type}-link" data-${type}-id="${safeId}" onclick="${handler}">[${safeLabel}]</a>`
}

export function preprocessWikilinks(source: string): string {
  return source.replace(WIKI_TYPED, (_m, type: string, id: string, label?: string) => {
    return wikiToHtml(type.toLowerCase(), id, label || id)
  })
}

export function extractMermaidFences(source: string): { text: string; blocks: string[] } {
  const blocks: string[] = []
  const text = source.replace(/```mermaid\s*\n([\s\S]*?)```/gi, (_m, body: string) => {
    const idx = blocks.length
    blocks.push(body.replace(/^\n+|\n+$/g, ''))
    return `\n\n<!--MERMAID_${idx}-->\n\n`
  })
  return { text, blocks }
}

export function restoreMermaidPlaceholders(html: string, blocks: string[]): string {
  return html.replace(/<!--MERMAID_(\d+)-->/g, (_m, idxStr: string) => {
    const idx = Number(idxStr)
    const source = blocks[idx] || ''
    const encoded = encodeURIComponent(source)
    return `<div class="note-mermaid" data-mermaid="${encoded}"></div>`
  })
}

export function markdownToHtml(source: string): string {
  if (!source) return ''
  const { text: withoutMermaid, blocks } = extractMermaidFences(source)
  const withLinks = preprocessWikilinks(withoutMermaid)

  let html: string
  try {
    html = marked.parse(withLinks, { async: false }) as string
  } catch {
    html = escapeHtml(source).replace(/\n/g, '<br>')
  }

  return restoreMermaidPlaceholders(html, blocks)
}
