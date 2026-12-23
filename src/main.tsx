import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { Ellipsis, Flag, Info, Plus } from 'lucide-react'
import Frame from './Frame'
import { InteractivePage } from './Interactive'
import type { PageMode } from './limits'
import './styles.css'

function Viewer({ html, mode }: { html: string; mode?: PageMode }) {
  const [report, setReport] = useState('Report page')
  async function reportPage() {
    if (!confirm('Report this page for review?')) return
    try {
      const response = await fetch(location.pathname, { method: 'POST', headers: { 'X-Report': '1' } })
      if (!response.ok) throw new Error()
      setReport('Report received')
    } catch {
      setReport('Retry report')
    }
  }
  return <main className="viewer">
    <button type="button" className="page-options" aria-label="Page options" title="Page options" popoverTarget="viewer-menu"><Ellipsis /></button>
    <div id="viewer-menu" popover="auto">
      <a href="/editor" target="_blank" rel="noreferrer"><Plus />Create your own page</a>
      <a href="/docs" target="_blank" rel="noreferrer"><Info />About Tagmoth</a>
      <button onClick={reportPage} disabled={report === 'Report received'}><Flag />{report}</button>
    </div>
    {mode === 'interactive' ? <InteractivePage source={html} title={document.title} /> : <Frame source={html} />}
  </main>
}

const root = createRoot(document.getElementById('root')!)
const shared = document.getElementById('shared-page')
if (shared) {
  root.render(<Viewer {...JSON.parse(shared.textContent!)} />)
} else if (location.pathname === '/editor' || location.pathname === '/manage') {
  document.title = 'HTML editor · Tagmoth'
  import('./App').then(({ default: App }) => root.render(<App />))
} else {
  import('./Landing').then(({ default: Landing }) => root.render(<Landing />))
}
