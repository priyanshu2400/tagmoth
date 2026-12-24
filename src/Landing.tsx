import { useEffect, useState } from 'react'
import {
  ArrowRight, ArrowLeft, ArrowUpRight, Check, Clipboard, CodeXml, Eye, FileUp,
  KeyRound, LayoutGrid, Link2, Maximize2, Menu, Sparkles, X, Zap,
} from 'lucide-react'
import Frame from './Frame'
import { InteractiveFrame, InteractivePage } from './Interactive'
import { maxSizeLabel } from './limits'
import { findTemplate, promptFor, templates } from './templates'
import './landing.css'

const github = 'https://github.com/priyanshu2400/tagmoth'

function Header() {
  const [open, setOpen] = useState(false)
  return <header className="site-nav wrap" onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
    <a className="brand" href="/"><img src="/mark.svg" alt="" />Tagmoth</a>
    <nav className={open ? 'open' : ''} onClick={() => setOpen(false)} aria-label="Main">
      <a href="/examples">Templates</a>
      <a href="/#how">How it works</a>
      <a href="/#prompts"><Sparkles />AI prompts</a>
      <a href="/#guide">FAQ</a>
      <a className="mobile-manage" href="/manage">Manage page</a>
    </nav>
    <a className="manage-link" href="/manage"><KeyRound />Manage page</a>
    <a className="cta dark" href="/editor">Open editor <ArrowUpRight /></a>
    <button className="mobile-menu" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? <X /> : <Menu />}
    </button>
  </header>
}

function Copy({ text, label, className }: { text: string; label: string; className: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this text', text)
    }
  }
  return <button onClick={copy} className={className} aria-live="polite">
    {copied ? <Check /> : label === 'Copy prompt' ? <Clipboard /> : <Link2 />}
    {copied ? 'Copied!' : label}
  </button>
}

function Showcase() {
  const game = findTemplate('cloud-hop')!
  return <div className="showcase">
    <i className="pixel" aria-hidden="true" /><i className="pixel" aria-hidden="true" />
    <div className="demo-window">
      <div className="browser-bar">
        <div aria-hidden="true"><i /><i /><i /></div>
        <span><CodeXml />cloud-hop.html</span>
        <a href="/examples/cloud-hop" aria-label="Expand Cloud Hop"><Maximize2 /></a>
      </div>
      <div className="demo-screen"><InteractiveFrame source={game.html} autoFocus={false} /></div>
      <div className="demo-controls">
        <strong>Live demo</strong><span>Tap or press <kbd>Space</kbd> to jump</span>
        <a href="/editor?template=cloud-hop">Edit code <ArrowUpRight /></a>
      </div>
    </div>
  </div>
}

function Hero() {
  return <section className="hero">
    <div className="wrap">
      <div className="intro">
        <a className="announcement" href="/examples?type=interactive"><Zap />Now with JavaScript <ArrowRight /></a>
        <h1>One file.<br /><em>One live link.<svg viewBox="0 0 260 18" aria-hidden="true">
          <path d="M4 15Q110 -4 255 10" />
        </svg></em></h1>
        <p>Turn HTML, CSS, and JavaScript into a shareable website, game, or demo. Paste your code or upload a single HTML file.</p>
        <div className="actions">
          <a href="/editor" className="cta purple">Start creating <ArrowRight /></a>
          <a href="#gallery" className="cta secondary"><LayoutGrid />Browse templates</a>
        </div>
        <div className="benefits"><Check />Free to use <Check />No sign-up required</div>
      </div>
      <Showcase />
    </div>
  </section>
}

function Gallery({ all }: { all: boolean }) {
  const [filter, setFilter] = useState(new URLSearchParams(location.search).get('type') === 'interactive' ? 'Interactive' : 'All')
  const shown = all ? templates.filter(t => filter === 'All' || (filter === 'Interactive') === !!t.interactive) : templates.slice(0, 3)
  return <section id="gallery" className="gallery wrap">
    <div className="section-title">
      {all ? <h1>Templates</h1> : <h2>Start with a template</h2>}
      {all ? <div className="filters" role="group" aria-label="Template type">
        {['All', 'Interactive', 'Static'].map(type =>
          <button key={type} aria-pressed={filter === type} onClick={() => setFilter(type)}>{type}</button>)}
      </div> : <a href="/examples">View all templates <ArrowRight /></a>}
    </div>
    <div className="cards">
      {shown.map(template =>
        <article key={template.slug}>
          <a className="thumbnail" href={'/examples/' + template.slug} aria-label={'Preview ' + template.title}>
            <div inert className="miniature">
              {template.interactive ? <InteractiveFrame source={template.html} autoFocus={false} /> : <Frame source={template.html} />}
            </div>
            <span><Eye /> Preview</span>
          </a>
          <div className="caption">
            <h3><a href={'/examples/' + template.slug}>{template.title}</a></h3>
            {template.interactive && <small><Zap />Interactive</small>}
            <a href={'/editor?template=' + template.slug} aria-label={'Use template ' + template.title}><span>Use template</span><ArrowUpRight /></a>
          </div>
        </article>
      )}
    </div>
  </section>
}

function How() {
  return <section className="how wrap" id="how">
    <h2>How it works</h2>
    <div className="steps">
      <div><FileUp /><h3>Bring your code</h3><p>Paste code, drop in one HTML file up to {maxSizeLabel}, or start with a template.</p></div>
      <div><CodeXml /><h3>Try it out</h3><p>Preview on desktop or mobile. For inline JavaScript, choose Interactive and select Run preview.</p></div>
      <div><Link2 /><h3>Share your link</h3><p>Pick a custom address and publish for an hour, a day, or a week. Save your private key to make changes later.</p></div>
    </div>
  </section>
}

function Prompts() {
  const [choice, setChoice] = useState(templates[0])
  const text = promptFor(choice)
  return <section className="prompts wrap" id="prompts">
    <div>
      <Sparkles />
      <h2>Starting with AI?</h2>
      <p>Choose a prompt, fill in the brackets in your AI chat, then paste the generated HTML into Tagmoth.</p>
      <a className="explore" href="/editor">Open editor <ArrowRight /></a>
    </div>
    <div className="prompt-box">
      <select value={choice.slug} aria-label="Prompt type" onChange={e => setChoice(findTemplate(e.target.value)!)}>
        {templates.map(template => <option key={template.slug} value={template.slug}>{template.title}</option>)}
      </select>
      <p>{text}</p>
      <Copy key={choice.slug} className="cta dark" label="Copy prompt" text={text} />
    </div>
  </section>
}

function Guide() {
  return <section className="guide wrap" id="guide">
    <h2>Quick answers</h2>
    <details><summary>What can I publish?</summary>
      <p>One UTF-8 HTML file up to {maxSizeLabel}, with inline CSS, system fonts and embedded images. Scripts are off by default. Choose Interactive to run inline JavaScript automatically when the page opens.</p>
    </details>
    <details><summary>Can visitors contact me or open my social profiles?</summary>
      <p>Yes. Both modes support HTTPS links for Instagram, WhatsApp, Google Maps and other websites. Published links open in the same tab. Use mailto: for email or tel: for phone numbers.</p>
      <p>Try the <a href="/examples/menu">bakery menu</a>. Replace the sample email and map link with your own before sharing.</p>
    </details>
    <details><summary>What can interactive pages do?</summary>
      <p>Use buttons, sliders, calculators and canvas graphics. The sandbox blocks external scripts, API calls, form submissions and pop-ups. Only run code you trust. Never enter sensitive details. On a shared page, select the three dots in the corner, then Stop. If a script freezes the tab, close it.</p>
    </details>
    <details><summary>Who can see my page?</summary>
      <p>Anyone with the link can view the page and its HTML, including comments. Keep personal information and secrets out of uploads. The link expires after the period you choose.</p>
    </details>
    <details><summary>Can I choose the link and sharing preview?</summary>
      <p>Yes. Select Publish page to edit the title, address and description. For example, your address could be tagmoth.pages.dev/our-wedding. Social apps decide how to display and cache previews.</p>
      <p>The address stays with the page. Names stay reserved for 30 days after the original expiry, even if you delete early. Older links keep working until they expire.</p>
    </details>
    <details><summary>Can I change a page after publishing?</summary>
      <p>Open <a href="/manage">Manage page</a> and paste your private key. You can save up to five versions, restore a previous version or delete your page. Edits keep the original link and expiry.</p>
    </details>
  </section>
}

function Footer() {
  return <footer className="bottom wrap">
    <a className="brand" href="/"><img src="/mark.svg" alt="" />Tagmoth</a>
    <a href="/manage"><KeyRound />Manage page</a>
    <a href="/docs">Help</a>
    <a href={github}>GitHub <ArrowUpRight /></a>
  </footer>
}

export default function Landing() {
  const path = location.pathname
  const gallery = path === '/examples'
  const docs = path === '/docs'
  const example = findTemplate(path.split('/')[2])

  useEffect(() => {
    const section = document.getElementById(location.hash.slice(1))
    section?.scrollIntoView()
    if (example || gallery || docs) {
      document.title = (example?.title ?? (gallery ? 'Templates' : 'Help')) + ' · Tagmoth'
    }
  }, [docs, example, gallery])

  if (example) return <main className="landing expanded-example">
    <div className="example-tools">
      <a href="/examples"><ArrowLeft /> Templates</a>
      <strong>{example.title}</strong>
      <a className="cta purple" href={'/editor?template=' + example.slug}>Use template <ArrowUpRight /></a>
    </div>
    {example.interactive ? <InteractivePage source={example.html} /> : <Frame source={example.html} />}
  </main>

  return <div className={'landing' + (path === '/' ? ' home' : ' inner')}>
    <Header />
    <main>
      {path === '/' && <Hero />}
      {!docs && <Gallery all={gallery} />}
      {!gallery && <><How /><Prompts /><Guide /></>}
    </main>
    <Footer />
  </div>
}
