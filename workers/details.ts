import { type ShareDetails } from '../src/address'
import { reply } from './common'

// Metadata travels separately from the raw, size-limited HTML upload.
export function readDetails(request: Request): ShareDetails | null | Response {
  const header = request.headers.get('X-Page-Details')
  if (header === null) return null
  try {
    const { title, description } = JSON.parse(decodeURIComponent(header))
    if (typeof title === 'string' && typeof description === 'string' &&
        title.length <= 100 && description.length <= 240 && !/[\x00-\x1f\x7f]/.test(title + description)) {
      return { title: title.trim(), description: description.trim() }
    }
  } catch { /* Reject malformed or repeated headers. */ }
  return reply('Check the page title and description.', 400)
}

function escapeHTML(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

export function shareHead(shell: string, details: ShareDetails, url: string) {
  const title = escapeHTML(details.title || 'Shared page')
  const description = escapeHTML(details.description || details.title || 'Open this shared page.')
  const canonical = escapeHTML(url)
  const tags = `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="robots" content="noindex">
    <link rel="icon" href="/page.svg">`
  // Theme choices belong to the editor's origin. Skip that request here.
  return shell.replace(/<script src="\/theme\.js"><\/script>/, '').replace(/<link rel="icon"[^>]*>/, '').replace(/<meta name="description"[^>]*>/, '')
    .replace(/<title>[^<]*<\/title>/, () => tags)
}
