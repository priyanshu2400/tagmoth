import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, Mail, Phone } from 'lucide-react'

type Destination = { href: string; kind: 'web' | 'mail' | 'phone'; recipient: string }

// Parse again in the shell. Never trust link labels, target attributes or
// destination details provided by a page.
export function destination(value: unknown): Destination | null {
  if (typeof value !== 'string' || value.length > 4096 ||
      /[\x00-\x1f\x7f\\\u202a-\u202e\u2066-\u2069]/.test(value)) return null
  const raw = value.trim()
  if (/^tel:/i.test(raw)) {
    const number = raw.slice(4).replace(/[ .()-]/g, '')
    if (!/^\+?\d{3,15}$/.test(number)) return null
    return { kind: 'phone', recipient: number, href: 'tel:' + number }
  }
  if (!/^(https:\/\/[^/\s?#]|mailto:)/i.test(raw)) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol === 'https:' && url.hostname && !url.username && !url.password) {
    return { kind: 'web', recipient: url.host, href: url.href }
  }
  if (url.protocol !== 'mailto:' || url.hash ||
      !/^[a-z0-9._+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.pathname)) return null
  // Permit one visible recipient and an optional draft. Never add hidden
  // recipients, attachments or additional mail headers.
  const draft = new URLSearchParams()
  for (const [key, text] of url.searchParams) {
    if ((key !== 'subject' && key !== 'body') || draft.has(key) ||
        /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text) ||
        (key === 'subject' && /[\r\n]/.test(text))) return null
    draft.set(key, text)
  }
  url.search = draft.toString().replaceAll('+', '%20')
  return { kind: 'mail', recipient: url.pathname, href: url.href }
}

export function useOutbound(preview: boolean) {
  const [pending, setPending] = useState<Destination | null>(null)
  const requestLink = useCallback((value: unknown) => {
    const link = destination(value)
    if (!link || !navigator.userActivation?.isActive || document.querySelector('dialog[open]')) return
    // A preview must not navigate away from an unsaved draft or its private key.
    if (preview) setPending(current => current ?? link)
    else window.location.assign(link.href)
  }, [preview])
  const dialog = pending && <ConfirmLink link={pending} close={() => setPending(null)} />
  return { requestLink, dialog }
}

function ConfirmLink({ link, close }: { link: Destination; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = ref.current!
    element.showModal()
    return () => element.close()
  }, [])
  const web = link.kind === 'web'
  const mail = link.kind === 'mail'
  const Icon = web ? ArrowUpRight : mail ? Mail : Phone
  const title = web ? 'Open external link?' : mail ? 'Open email app?' : 'Open phone app?'
  return createPortal(<dialog ref={ref} className="outbound" aria-label={title}
    onCancel={event => { event.preventDefault(); close() }}>
    <div className="outbound-brand"><img src="/mark.svg" alt="" />Tagmoth</div>
    <h2>{title}</h2>
    <p>{web ? 'Check the address before opening this page in a new tab.' :
      mail ? 'You can review the message before sending it.' : 'Check the number before placing a call.'}</p>
    <div className="destination" dir="ltr">
      <strong>{link.recipient}</strong>
      {(web || (mail && link.href.includes('?'))) && <span>{link.href}</span>}
    </div>
    <div className="outbound-actions">
      <button className="outline" onClick={close}>Cancel</button>
      <a href={link.href} className="primary" target={web ? '_blank' : undefined}
        rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={event => {
          if (!event.isTrusted) event.preventDefault()
          else setTimeout(close, 0)
        }}>
        {web ? 'Open link' : mail ? 'Open email app' : 'Open phone app'}<Icon />
      </a>
    </div>
  </dialog>, document.body)
}
