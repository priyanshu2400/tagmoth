import { useState } from 'react'
import { ArrowUpRight, Check, Eye, EyeOff, FileDown, KeyRound, Laptop, X } from 'lucide-react'
import type { Page } from './api'
import { forgetPage, isKept, keepPage, keyOf, pageName, savedPages, type SavedPage } from './storage'
import { CopyButton, formatTime, save, timeLeft } from './ui'

function keyFile(page: Page, title: string) {
  return new Blob([[
    'Tagmoth private key',
    '',
    'Page:    ' + (title || pageName(page.url)),
    'Link:    ' + page.url,
    'Expires: ' + formatTime(page.expires),
    'Key:     ' + keyOf(page),
    '',
    'To edit or delete the page, open ' + location.origin + '/manage and add this file or the key.',
    'Anyone who has this key can change your page. Share the link and keep the key.',
    '',
  ].join('\n')], { type: 'text/plain;charset=utf-8' })
}

export function KeyBox({ page, title, saved, onSaved }: {
  page: Page; title: string; saved: boolean; onSaved: () => void
}) {
  const [shown, setShown] = useState(false)
  const [kept, setKept] = useState(() => isKept(page))
  const [failed, setFailed] = useState(false)
  return <section className={'key-box' + (saved ? ' saved' : '')} aria-labelledby="key-title">
    <h3 id="key-title">{saved ? <Check /> : <KeyRound />}{saved ? 'Private key saved' : 'Save your private key'}</h3>
    <p>{saved ? 'You need it to edit, restore or delete this page. Keep it to yourself.'
      : 'It is the only way to edit or delete this page. Tagmoth cannot recover it for you.'}</p>
    <div className="field-row">
      <input aria-label="Private key" type={shown ? 'text' : 'password'} readOnly value={keyOf(page)}
        autoComplete="off" onFocus={event => event.target.select()} />
      <button type="button" className="icon" aria-label={shown ? 'Hide key' : 'Show key'} title={shown ? 'Hide key' : 'Show key'}
        onClick={() => setShown(!shown)}>{shown ? <EyeOff /> : <Eye />}</button>
    </div>
    <div className="key-actions">
      <button type="button" className={saved ? 'outline' : 'primary'} onClick={() => {
        save(keyFile(page, title), 'tagmoth-key-' + pageName(page.url).toLowerCase().replace(' ', '-') + '.txt')
        onSaved()
      }}><FileDown />Download key</button>
      <CopyButton label="Copy key" value={keyOf(page)} onCopy={onSaved} />
    </div>
    <label className="check"><input type="checkbox" checked={kept} onChange={() => {
      const ok = kept ? forgetPage(page.url) : keepPage(page, title)
      setFailed(!ok)
      if (!ok) return
      setKept(!kept)
      if (!kept) onSaved()
    }} /><span>Keep the key in this browser<small>Leave this off on a shared computer.</small></span></label>
    {failed && <p role="alert" className="error">This browser blocked storage. Download or copy the key instead.</p>}
  </section>
}

export function SavedPages({ open, busy }: { open: (page: Page) => void; busy: boolean }) {
  const [pages, setPages] = useState(savedPages)
  const [failed, setFailed] = useState(false)
  return <section className="saved-pages" aria-labelledby="saved-title">
    <h2 id="saved-title"><Laptop />Kept in this browser</h2>
    {!pages.length && <p>Nothing yet. When you publish, tick “Keep the key in this browser” and the page will be listed here.</p>}
    <ul>{pages.map((item: SavedPage) => <li key={item.url}>
      <div>
        <a href={item.url} target="_blank" rel="noreferrer">{item.title || pageName(item.url)}<ArrowUpRight /></a>
        <span>{item.title && pageName(item.url) + ', '}{timeLeft(item.expires)} left</span>
      </div>
      {item.id && item.token ? <button className="outline" disabled={busy} aria-label={'Edit ' + (item.title || pageName(item.url))}
        onClick={() => open({ id: item.id!, token: item.token!, url: item.url, expires: item.expires })}>Edit</button>
        : <span>Link only</span>}
      <button className="icon" title="Forget on this device" aria-label={'Forget ' + (item.title || pageName(item.url))} onClick={() => {
        if (item.token && !confirm('Forget this key? Without another copy you will not be able to edit or delete the page.')) return
        if (forgetPage(item.url)) setPages(savedPages())
        else setFailed(true)
      }}><X /></button>
    </li>)}</ul>
    {failed && <p role="alert" className="error">This browser blocked storage.</p>}
  </section>
}
