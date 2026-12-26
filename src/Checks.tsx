import { TriangleAlert } from 'lucide-react'
import type { Finding } from './check'

export function Checks({ findings, interactive, open = false }: {
  findings: Finding[]; interactive: () => void; open?: boolean
}) {
  if (!findings.length) return null
  return <details className="checks" open={open || undefined}>
    <summary><TriangleAlert />{findings.length === 1 ? findings[0].title
      : findings.length + ' things will not work once published'}</summary>
    <ul>{findings.map(item => <li key={item.title}>
      {findings.length > 1 && <strong>{item.title}</strong>}<span>{item.fix}</span>
    </li>)}</ul>
    {findings.some(item => item.interactive) &&
      <button type="button" className="outline" onClick={interactive}>Switch to Interactive</button>}
  </details>
}
