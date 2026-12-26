import { useState, type ReactNode } from 'react'
import { Menu, X } from 'lucide-react'
import { Brand, ThemeButton } from './ui'

const github = 'https://github.com/priyanshu2400/tagmoth'

// The same bar sits on every page. The editor swaps in its own links.
export function Header({ children, links, action }: { children?: ReactNode; links?: ReactNode; action?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const here = (path: string) => location.pathname === path ? 'page' as const : undefined
  return <header className="top" onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
    <Brand />
    {children}
    <nav id="menu" className={open ? 'open' : undefined} aria-label="Main" onClick={event => {
      if ((event.target as Element).closest('a, .menu-close')) setOpen(false)
    }}>
      {links ?? <>
        <a href="/examples" aria-current={here('/examples')}>Templates</a>
        <a href="/docs" aria-current={here('/docs')}>Guide</a>
        <a href="/manage" aria-current={here('/manage')}>Manage a page</a>
      </>}
      <ThemeButton />
    </nav>
    {action ?? <a className="primary" href="/editor">Open the editor</a>}
    <button className="icon menu-button" aria-label="Menu" aria-expanded={open} aria-controls="menu"
      onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
  </header>
}

export function Footer() {
  return <footer className="bottom">
    <Brand />
    <p>Pages last a week at most, then they are gone.</p>
    <nav aria-label="Footer">
      <a href="/examples">Templates</a>
      <a href="/docs">Guide</a>
      <a href="/manage">Manage a page</a>
      <a href={github}>Source on GitHub</a>
    </nav>
  </footer>
}
