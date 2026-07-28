/** Fix common AI-generated Mermaid that breaks the parser (unquoted parens in labels). */

const NEEDS_QUOTE = /[()<>]|<=|>=/

function quoteLabel(label: string): string {
  return label.trim().replace(/"/g, "'")
}

export function sanitizeMermaidSource(source: string): string {
  return source.split('\n').map(sanitizeMermaidLine).join('\n')
}

function sanitizeMermaidLine(line: string): string {
  let out = line

  out = out.replace(/\b([A-Za-z][\w]*)\{([^"{}]+)\}/g, (full, id: string, label: string) => {
    const trimmed = label.trim()
    if (trimmed.startsWith('"') || !NEEDS_QUOTE.test(trimmed)) return full
    return `${id}{"${quoteLabel(trimmed)}"}`
  })

  out = out.replace(/\b([A-Za-z][\w]*)\[([^\[\]]+)\]/g, (full, id: string, label: string) => {
    const trimmed = label.trim()
    if (trimmed.startsWith('"') || !NEEDS_QUOTE.test(trimmed)) return full
    return `${id}["${quoteLabel(trimmed)}"]`
  })

  out = out.replace(/\b([A-Za-z][\w]*)\(([^"()]+)\)/g, (full, id: string, label: string) => {
    const trimmed = label.trim()
    if (trimmed.startsWith('"') || !/[()]/.test(trimmed)) return full
    return `${id}("${quoteLabel(trimmed)}")`
  })

  return out
}
