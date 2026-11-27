import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './premium.css'
import './sanctuary.css'
import App from './App.tsx'

function markMaterialIconsReady(): void {
  const root = document.documentElement
  const mark = (state: 'ready' | 'failed') => {
    root.setAttribute('data-ms-icons', state)
  }

  const probe = async () => {
    try {
      if (!document.fonts?.load) {
        // Older engines: assume stylesheet will apply; reveal after a short beat.
        window.setTimeout(() => mark('ready'), 120)
        return
      }
      await document.fonts.load("24px 'Material Symbols Outlined'")
      const ok = document.fonts.check("24px 'Material Symbols Outlined'")
      mark(ok ? 'ready' : 'failed')
    } catch {
      mark('failed')
    }
  }

  void probe()
  // Late-loading / cached font face events
  document.fonts?.addEventListener?.('loadingdone', () => {
    if (document.fonts.check("24px 'Material Symbols Outlined'")) {
      mark('ready')
    }
  })
  window.setTimeout(() => {
    if (root.getAttribute('data-ms-icons') !== 'ready') {
      const ok = document.fonts?.check?.("24px 'Material Symbols Outlined'")
      mark(ok ? 'ready' : 'failed')
    }
  }, 4000)
}

markMaterialIconsReady()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
