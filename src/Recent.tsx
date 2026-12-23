import { useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import type { Page } from './api'
import { slugError } from './address'

const storageKey = 'tagmoth.links'
type RecentLink = Pick<Page, 'url' | 'expires'>

function readLinks(): RecentLink[] {
  try {
    const values = JSON.parse(localStorage.getItem(storageKey) || '[]')
    return values.filter((link: RecentLink) => {
      const url = new URL(link.url)
      return link.expires * 1000 > Date.now() &&
        ['https:', 'http:'].includes(url.protocol) &&
        (/^\/p\/[0-9a-f]{32}$/.test(url.pathname) || !slugError(url.pathname.slice(1)))
    })
  } catch {
    return []
  }
}

function saveLinks(links: RecentLink[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(links.slice(0, 8)))
    return true
  } catch {
    return false
  }
}

export function forgetLink(url: string) {
  return saveLinks(readLinks().filter(link => link.url !== url))
}

export function RememberLink({ page }: { page: Page }) {
  const [saved, setSaved] = useState(() => readLinks().some(link => link.url === page.url))
  const [failed, setFailed] = useState(false)

  function toggle() {
    const { url, expires } = page
    const ok = saved ? forgetLink(url) : saveLinks([{ url, expires }, ...readLinks().filter(link => link.url !== url)])
    setFailed(!ok)
    if (ok) setSaved(!saved)
  }
  return <>
    <label className="remember"><input type="checkbox" checked={saved} onChange={toggle} />
      Remember this link on this device</label>
    {failed && <p role="alert">Your browser blocked local storage.</p>}
  </>
}

export function RecentLinks() {
  const [links, setLinks] = useState(readLinks)
  const [error, setError] = useState(false)
  if (!links.length) return null

  return <section className="recents">
    <h3>Recent links on this device</h3>
    {links.map(link => <div key={link.url}>
      <a target="_blank" rel="noreferrer" href={link.url} title={link.url}>
        <span>{new URL(link.url).pathname.split('/').pop()}</span><ArrowUpRight />
      </a>
      <span>Expires {new Date(link.expires * 1000).toLocaleDateString()}</span>
      <button title="Forget link on this device" onClick={() => {
        if (forgetLink(link.url)) setLinks(readLinks())
        else setError(true)
      }}><X /></button>
    </div>)}
    {error && <p role="alert">Your browser blocked local storage.</p>}
  </section>
}
