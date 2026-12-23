import { useEffect, useState } from 'react'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, Clock3, Clipboard, CodeXml,
  Eye, FileUp, KeyRound, Link2, Menu, MousePointer2, Sparkles, X,
} from 'lucide-react'
import Frame from './Frame'
import { InteractivePage } from './Interactive'
import { maxSizeLabel } from './limits'
import { findTemplate, promptFor, templates } from './templates'
import './landing.css'

const github = 'https://github.com/priyanshu2400/tagmoth'

function Header() {
  const [open, setOpen] = useState(false)
  return <header className="site-nav wrap">
    <a className="brand" href="/"><img src="/mark.svg" alt="" />Tagmoth</a>
    <nav className={open ? 'open' : ''} onClick={() => setOpen(false)} aria-label="Main">
      <a href="/examples">Examples</a>
      <a href="/#how">How it works</a>
      <a href="/#prompts">AI prompts</a>
      <a href={github} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a>
    </nav>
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
  const featured = findTemplate('alpine-days')!
  const path = '/examples/' + featured.slug
  return <div className="showcase">
    <div className="back-sheet" />
    <a className="front-sheet" aria-label="Preview Alpine Days" href={path}>
      <div className="browser-bar"><i /><i /><i /><span>alpine-days.html</span><ArrowUpRight /></div>
      <div className="miniature" inert><Frame source={featured.html} /></div>
    </a>
    <div className="snippet" aria-hidden="true">
      <div><i /><i /><i /></div>
      <code>&lt;h1&gt;<b>Alpine Days</b>&lt;/h1&gt;</code>
      <code>&lt;p&gt;<b>A travel journal</b>&lt;/p&gt;</code>
    </div>
    <Copy className="copy-sample" text={location.origin + path} label="Copy example link" />
    <MousePointer2 className="pointer" aria-hidden="true" />
    <div className="accent" aria-hidden="true">✦</div>
    <div className="twinkle" aria-hidden="true">✦</div>
  </div>
}

function Hero() {
  return <section className="hero wrap">
    <div className="intro">
      <h1>Turn HTML into<br />a <em>live link.</em></h1>
      <p>Paste HTML from your AI chat or upload a file. Share a static page or an interactive JavaScript demo in seconds.</p>
      <div className="actions">
        <a href="/editor" className="cta purple">Start publishing <ArrowRight /></a>
        <a href="#gallery" className="explore">See examples <ArrowDown /></a>
      </div>
      <div className="benefits"><Check /> Free to use <Check /> No sign-up required</div>
    </div>
    <Showcase />
  </section>
}

function Gallery({ all }: { all: boolean }) {
  return <section id="gallery" className="gallery wrap">
    <div className="section-title">
      {all ? <h1>Example gallery</h1> : <h2>Made with Tagmoth</h2>}
      {all ? <a href="/"><ArrowLeft /> Home</a> : <a href="/examples">View all examples <ArrowRight /></a>}
    </div>
    <div className="cards">
      {(all ? templates : templates.slice(0, 3)).map(template =>
        <article key={template.slug}>
          <a className="thumbnail miniature" href={'/examples/' + template.slug} aria-label={'Preview ' + template.title}>
            <div inert><Frame source={template.html} /></div>
            {template.interactive && <b className="js-badge">Interactive</b>}
            <span><Eye /> Preview</span>
          </a>
          <div className="caption">
            <h3><a href={'/examples/' + template.slug}>{template.title}</a></h3>
            <a href={'/editor?template=' + template.slug}>Use template <ArrowUpRight /></a>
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
      <div><FileUp /><h3>Bring your HTML</h3><p>Paste a snippet, drop in a single HTML file up to {maxSizeLabel}, or customize an example.</p></div>
      <div><CodeXml /><h3>Make it yours</h3><p>Preview on desktop or phone. For inline JavaScript, choose Interactive and press Run preview.</p></div>
      <div><Clock3 /><h3>Choose how long to share</h3><p>Publish for an hour, a day or a week. Save your private key to update, restore or delete the page.</p></div>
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
      document.title = (example?.title ?? (gallery ? 'Examples' : 'Help')) + ' · Tagmoth'
    }
  }, [docs, example, gallery])

  if (example) return <main className="landing expanded-example">
    <div className="example-tools">
      <a href="/examples"><ArrowLeft /> Examples</a>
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
