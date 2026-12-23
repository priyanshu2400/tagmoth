import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { Flag } from 'lucide-react'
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
    <header><strong className="brand"><img src="/mark.svg" alt="" />Tagmoth</strong>
      <span>User-published page</span>
      <button onClick={reportPage} disabled={report === 'Report received'}><Flag />{report}</button>
    </header>
    {mode === 'interactive' ? <InteractivePage source={html} /> : <Frame source={html} />}
  </main>
}

const root = createRoot(document.getElementById('root')!)
const shared = document.getElementById('shared-page')
if (shared) {
  document.title = 'Shared page · Tagmoth'
  root.render(<Viewer {...JSON.parse(shared.textContent!)} />)
} else if (location.pathname === '/editor' || location.pathname === '/manage') {
  document.title = 'HTML editor · Tagmoth'
  import('./App').then(({ default: App }) => root.render(<App />))
} else {
  import('./Landing').then(({ default: Landing }) => root.render(<Landing />))
}
