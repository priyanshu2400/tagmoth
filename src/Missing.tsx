import { ArrowUpRight, RotateCw } from 'lucide-react'
import { Brand } from './ui'

export type Problem = 'ended' | 'missing' | 'trouble'

const copy = {
  ended: {
    title: 'This page has ended',
    body: 'Pages on Tagmoth stay online for a week at most. This one expired, or the person who made it took it down.',
    next: 'Need what was here? Ask whoever sent you the link to publish it again.',
  },
  missing: {
    title: 'There is no page here',
    body: 'Check the address for a missing or extra letter. If someone sent it to you, ask them to copy the link again.',
    next: '',
  },
  trouble: {
    title: 'This page could not open',
    body: 'Something went wrong on our side or with your connection. Drafts in the editor are kept in your browser.',
    next: '',
  },
}

// The two wings of the mark, folded.
function RestingMoth() {
  return <svg className="resting" viewBox="0 0 120 120" aria-hidden="true">
    <path className="wing-stroke" d="M50 34 18 92l32 8M70 34l32 58-32 8" />
    <path className="body-stroke" d="M54 24 40 8m26 16L80 8" />
    <rect className="body-fill" x="51" y="22" width="18" height="84" rx="9" />
  </svg>
}

export default function Missing({ kind }: { kind: Problem }) {
  const { title, body, next } = copy[kind]
  return <div className="missing">
    <header><Brand /></header>
    <main>
      <RestingMoth />
      <h1>{title}</h1>
      <p>{body}</p>
      {next && <p>{next}</p>}
      <div className="actions">
        {kind === 'trouble' && <button className="primary" onClick={() => location.reload()}><RotateCw />Try again</button>}
        <a className={kind === 'trouble' ? 'outline' : 'primary'} href="/editor">Make a page</a>
        <a className="outline" href="/examples">Browse templates</a>
      </div>
      {kind === 'ended' && <p className="aside">Was this your page? <a href="/docs#key">See what you can still do<ArrowUpRight /></a></p>}
    </main>
  </div>
}
