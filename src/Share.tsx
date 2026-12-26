import { useRef } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { ArrowUpRight, FileDown, Mail, MessageCircle, Share2 } from 'lucide-react'
import type { Page } from './api'
import { pageName } from './storage'
import { CopyButton, formatTime, save, timeLeft } from './ui'

export default function Share({ page, title }: { page: Page; title: string }) {
  const code = useRef<HTMLCanvasElement>(null)
  const local = new URL(page.url).hostname === '127.0.0.1'
  const name = title || 'A page for you'
  const text = encodeURIComponent(name + '\n' + page.url)
  return <section className="share" aria-label="Share the link">
    <div className="field-row">
      <input aria-label="Public link" readOnly value={page.url} onFocus={event => event.target.select()} />
      <CopyButton label="Copy link" done="Copied" className="primary" value={page.url} />
    </div>
    <p>{local ? 'This link works on this computer while Tagmoth is running.' : 'Anyone with this link can open the page.'}
      {' '}It ends in {timeLeft(page.expires)}, on {formatTime(page.expires)}.</p>
    <div className="share-ways">
      <figure>
        <QRCodeCanvas ref={code} value={page.url} size={640} marginSize={3} role="img" aria-label="QR code for the public link" />
        <button className="outline" onClick={() => code.current?.toBlob(blob => {
          if (blob) save(blob, 'qr-' + pageName(page.url).slice(0, 48) + '.png')
        })}><FileDown />Save QR code</button>
      </figure>
      <ul>
        <li><a href={page.url} target="_blank" rel="noreferrer"><ArrowUpRight />Open the page</a></li>
        {'share' in navigator && <li><button onClick={() => {
          navigator.share({ title: name, url: page.url }).catch(() => {})
        }}><Share2 />Share from this device</button></li>}
        <li><a href={'https://wa.me/?text=' + text} target="_blank" rel="noreferrer"><MessageCircle />Send on WhatsApp</a></li>
        <li><a href={'mailto:?subject=' + encodeURIComponent(name) + '&body=' + text} target="_blank" rel="noreferrer"><Mail />Send by email</a></li>
      </ul>
    </div>
  </section>
}
