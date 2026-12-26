import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, Play } from 'lucide-react'
import Frame from './Frame'
import { InteractiveFrame, InteractivePage } from './Interactive'
import { maxSizeLabel } from './limits'
import { Footer, Header } from './Site'
import { sendToEditor } from './storage'
import { findTemplate, promptFor, templates, type Template } from './templates'
import { CopyButton } from './ui'
import './landing.css'

const Guide = lazy(() => import('./Guide'))

const starter = `<style>
  body { background: #ffd23f; color: #1d3557;
    font: 700 20px/1.5 system-ui; padding: 8% }
  h1 { font-size: 13vmin; line-height: 1; margin: 0 }
</style>
<h1>Dinner on the roof</h1>
<p>Friday at 8. Bring a chair.</p>`

// The real thing, small: the same sanitised frame that published pages use.
function TryIt() {
  const [source, setSource] = useState(starter)
  const [blocked, setBlocked] = useState(false)
  return <form className="try" onSubmit={event => {
    event.preventDefault()
    if (sendToEditor(source)) location.assign('/editor')
    else setBlocked(true)
  }}>
    <div className="try-code">
      <label htmlFor="try-source">Your HTML</label>
      <textarea id="try-source" value={source} spellCheck={false} autoCapitalize="none" autoComplete="off"
        placeholder="Paste a page here" onFocus={event => { if (source === starter) event.target.select() }}
        onChange={event => setSource(event.target.value)} />
    </div>
    <div className="try-page">
      <span>Your page</span>
      <div inert>{source.trim() ? <Frame source={source.slice(0, 200000)} /> : <p>It appears here as you type.</p>}</div>
    </div>
    <button className="primary" disabled={!source.trim()}>Continue in the editor</button>
    {blocked && <p role="alert" className="error">This browser could not pass the code along. Copy it, then paste it in <a href="/editor">the editor</a>.</p>}
  </form>
}

function Hero() {
  return <section className="hero wrap">
    <div className="intro">
      <h1>Paste HTML. Send a link.</h1>
      <p className="lead">Tagmoth puts one file on the web for an hour, a day or a week, then it’s gone. No account needed.</p>
    </div>
    <TryIt />
  </section>
}

function Card({ template }: { template: Template }) {
  return <article>
    <a className="thumbnail" href={'/examples/' + template.slug} tabIndex={-1} aria-hidden="true">
      <img src={template.thumbnail} alt="" width="800" height="450" loading="lazy" decoding="async" />
    </a>
    <h3><a href={'/examples/' + template.slug}>{template.title}</a></h3>
    <p>{template.summary}</p>
    <a className="use" href={'/editor?template=' + template.slug} aria-label={'Use template ' + template.title}>Use template</a>
  </article>
}

function Featured() {
  const chosen = ['portfolio', 'invitation', 'menu'].map(slug => findTemplate(slug)!)
  return <section className="gallery wrap" id="gallery">
    <div className="section-title">
      <h2>Start from something finished</h2>
      <a href="/examples">See all {templates.length} templates</a>
    </div>
    <div className="cards">{chosen.map(template => <Card key={template.slug} template={template} />)}</div>
  </section>
}

function Gallery() {
  const [filter, setFilter] = useState(() => {
    const type = new URLSearchParams(location.search).get('type')
    return type === 'interactive' || type === 'static' ? type : 'all'
  })
  const shown = templates.filter(template => filter === 'all' || template.mode === filter)
  return <section className="gallery wrap">
    <div className="section-title">
      <div>
        <h1>Templates</h1>
        <p className="lead">Each one is a single HTML file. Open it, change the words, publish.</p>
      </div>
      <div className="mode-picker" role="group" aria-label="Template type">
        {[['all', 'All'], ['static', 'Static'], ['interactive', 'Interactive']].map(([type, label]) =>
          <button key={type} aria-pressed={filter === type} onClick={() => {
            setFilter(type)
            history.replaceState(null, '', '/examples' + (type === 'all' ? '' : '?type=' + type))
          }}>{label}</button>)}
      </div>
    </div>
    <div className="cards">{shown.map(template => <Card key={template.slug} template={template} />)}</div>
  </section>
}

function Playable() {
  const game = findTemplate('cloud-hop')!
  const [source, setSource] = useState<string>()
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle')
  return <section className="playable">
    <div className="wrap">
      <div>
        <h2>Games and tools work too</h2>
        <p>Cloud Hop is one HTML file. Choose Interactive when you publish and your JavaScript runs in a sealed frame, with no way to reach the web or the visitor’s data.</p>
        <a className="outline" href="/editor?template=cloud-hop">See the code</a>
      </div>
      <div className="demo-screen">
        {source ? <InteractiveFrame source={source} autoFocus={false} /> : <>
          <img src={game.thumbnail} alt="" width="800" height="450" loading="lazy" />
          <button className="primary" disabled={state === 'loading'} onClick={() => {
            setState('loading')
            game.load().then(setSource, () => setState('failed'))
          }}><Play />{state === 'loading' ? 'Loading…' : state === 'failed' ? 'Try again' : 'Play Cloud Hop'}</button>
        </>}
      </div>
    </div>
  </section>
}

function How() {
  return <section className="how wrap" id="how">
    <h2>What happens to your page</h2>
    <ol>
      <li><h3>You publish it</h3><p>Pick an address and how long it stays up. You can’t change either one later.</p></li>
      <li><h3>You get two things</h3><p>A link to share, and a private key to keep. The key is how you edit the page or take it down.</p></li>
      <li><h3>It ends</h3><p>After an hour, a day or a week the link stops working and the page is erased.</p></li>
    </ol>
  </section>
}

function Prompts() {
  const [choice, setChoice] = useState(templates[0])
  const text = promptFor(choice)
  return <section className="prompts wrap" id="prompts">
    <div>
      <h2>No HTML yet? Ask a chatbot for it</h2>
      <p>These prompts ask for a page that works here: one file, nothing loaded from elsewhere. Fill in the brackets, send it to ChatGPT, Claude or Gemini, and paste back what you get.</p>
    </div>
    <div className="prompt-box">
      <label htmlFor="prompt">Prompt for</label>
      <select id="prompt" value={choice.slug} onChange={event => setChoice(findTemplate(event.target.value)!)}>
        {templates.map(template => <option key={template.slug} value={template.slug}>{template.title}</option>)}
      </select>
      <p>{text}</p>
      <CopyButton key={choice.slug} className="primary" label="Copy prompt" value={text} />
    </div>
  </section>
}

function Example({ template }: { template: Template }) {
  const [source, setSource] = useState<string>()
  const [failed, setFailed] = useState(false)
  const load = () => {
    setFailed(false)
    template.load().then(setSource, () => setFailed(true))
  }
  useEffect(load, [template])
  return <main className="expanded-example">
    <div className="example-tools">
      <a href="/examples" aria-label="All templates"><ArrowLeft /><span>Templates</span></a>
      <h1>{template.title}</h1>
      <a className="primary" href={'/editor?template=' + template.slug}>Use template</a>
    </div>
    {source ? template.mode === 'interactive' ? <InteractivePage source={source} /> : <Frame source={source} />
      : <div className="waiting" role="status"><img src="/mark.svg" alt="" />
        {failed ? <><p>The template could not load.</p><button className="outline" onClick={load}>Try again</button></> : 'Loading the template…'}</div>}
  </main>
}

export default function Landing() {
  const path = location.pathname
  const home = path === '/'
  const gallery = path === '/examples'
  const example = findTemplate(path.split('/')[2])
  const page = example?.title ?? (gallery ? 'Templates' : home ? '' : 'Guide')

  useEffect(() => {
    if (page) document.title = page + ' | Tagmoth'
    // Questions lived on the homepage before they had their own page.
    if (home && location.hash === '#guide') location.replace('/docs')
    else if (home && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [home, page])

  if (example) return <Example template={example} />
  return <div className="landing">
    <Header />
    <main>
      {home ? <><Hero /><Featured /><Playable /><How /><Prompts /></>
        : gallery ? <Gallery />
        : <Suspense fallback={<div className="waiting" role="status">Loading the guide…</div>}><Guide /></Suspense>}
    </main>
    <Footer />
  </div>
}
