import DOMPurify from 'dompurify'
import { useMemo } from 'react'
import { destination, useOutbound } from './Outbound'

const policy = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'"

function isolatedDocument(source: string) {
  // Parse in an inert template. Keep real destinations in the parent.
  const template = document.createElement('template')
  template.innerHTML = source
  const clean = DOMPurify.sanitize(template.innerHTML, {
    FORCE_BODY: true,
    ALLOWED_TAGS: ('style a article aside main header footer nav section div span h1 h2 h3 h4 h5 h6 ' +
      'p pre code blockquote em i strong b u small sub sup mark abbr address time br hr figure ' +
      'figcaption img ul ol li dl dt dd table caption thead tbody tfoot tr th td details summary').split(' '),
    ALLOWED_ATTR: ['id','class','style','lang','dir','alt','title','width','height','colspan','rowspan','open','src','href'],
    ALLOW_DATA_ATTR: false,
  })
  const links: string[] = []
  template.innerHTML = clean
  for (const anchor of template.content.querySelectorAll('a[href]')) {
    const link = destination(anchor.getAttribute('href'))
    if (!link) anchor.removeAttribute('href')
    else {
      anchor.setAttribute('href', '#' + links.length)
      links.push(link.href)
    }
  }
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${template.innerHTML}</body></html>`
  return { html, links }
}

export default function Frame({ source, preview = false }: { source: string; preview?: boolean }) {
  const { html, links } = useMemo(() => isolatedDocument(source), [source])
  const { requestLink, dialog } = useOutbound(preview)
  // Only the scriptless, sanitized frame may expose its DOM to the parent.
  // Never combine allow-same-origin with allow-scripts.
  const linked = links.length > 0
  return <>
    {/* A destination-only edit leaves srcDoc unchanged. Refresh the listener too. */}
    <iframe key={links.join('\n')} title="Page preview" sandbox={linked ? 'allow-same-origin' : ''}
      referrerPolicy="no-referrer" srcDoc={html} onLoad={event => {
        if (!linked) return
        const doc = event.currentTarget.contentDocument
        if (!doc) return
        doc.onclick = event => {
          const anchor = (event.target as Element)?.closest?.('a[href]')
          if (!anchor) return
          event.preventDefault()
          if (event.isTrusted) requestLink(links[Number(anchor.getAttribute('href')!.slice(1))])
        }
      }} />
    {dialog}
  </>
}
