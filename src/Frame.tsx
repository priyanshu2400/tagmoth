import DOMPurify from 'dompurify'
import { useMemo } from 'react'

const policy = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'"

function isolatedDocument(source: string) {
  // Parse in an inert template. Only the empty-sandbox frame receives the sanitized markup.
  const template = document.createElement('template')
  template.innerHTML = source
  const clean = DOMPurify.sanitize(template.innerHTML, {
    FORCE_BODY: true,
    ALLOWED_TAGS: ('style article aside main header footer nav section div span h1 h2 h3 h4 h5 h6 ' +
      'p pre code blockquote em i strong b u small sub sup mark abbr address time br hr figure ' +
      'figcaption img ul ol li dl dt dd table caption thead tbody tfoot tr th td details summary').split(' '),
    ALLOWED_ATTR: ['id','class','style','lang','dir','alt','title','width','height','colspan','rowspan','open','src'],
    ALLOW_DATA_ATTR: false,
  })
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${clean}</body></html>`
}

export default function Frame({ source }: { source: string }) {
  const document = useMemo(() => isolatedDocument(source), [source])
  return <iframe title="Page preview" sandbox="" referrerPolicy="no-referrer" srcDoc={document} />
}
