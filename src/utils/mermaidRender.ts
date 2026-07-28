import { createApp, type App } from 'vue'
import MermaidViewer from '@/components/diagrams/MermaidViewer.vue'

const mountedApps = new WeakMap<HTMLElement, App>()

export function remountMermaidViewers(container: HTMLElement | null | undefined) {
  unmountMermaidViewers(container)
  mountMermaidViewers(container)
}

export function mountMermaidViewers(container: HTMLElement | null | undefined) {
  if (!container) return

  const blocks = container.querySelectorAll<HTMLElement>('.note-mermaid[data-mermaid]')
  for (const block of blocks) {
    if (block.dataset.viewerMounted === 'true') continue
    const source = decodeURIComponent(block.getAttribute('data-mermaid') || '')
    if (!source.trim()) continue

    block.innerHTML = ''
    block.dataset.viewerMounted = 'true'
    block.classList.add('note-mermaid-mounted')

    const app = createApp(MermaidViewer, { source })
    app.mount(block)
    mountedApps.set(block, app)
  }
}

export function unmountMermaidViewers(container: HTMLElement | null | undefined) {
  if (!container) return
  const blocks = container.querySelectorAll<HTMLElement>('.note-mermaid-mounted')
  for (const block of blocks) {
    const app = mountedApps.get(block)
    if (app) {
      app.unmount()
      mountedApps.delete(block)
    }
    block.dataset.viewerMounted = 'false'
    block.classList.remove('note-mermaid-mounted')
  }
}
