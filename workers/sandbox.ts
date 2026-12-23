// This fixed document is served on both Worker origins. It receives one
// selected HTML snapshot through a private channel, never an owner key.
// The response policy applies before parsing any author-controlled bytes.
const runner = `<!doctype html><meta charset="utf-8"><title>Tagmoth sandbox</title>
<script>
if (window.parent !== window && self.origin === 'null') {
  const channel = new MessageChannel()
  channel.port1.onmessage = ({ data }) => {
    channel.port1.onmessage = null
    if (typeof data !== 'string') return
    const requestLink = channel.port1.postMessage.bind(channel.port1)
    document.open()
    // document.open clears listeners. Install before any author code runs.
    // Capture native methods before the page runs. The shell validates
    // the destination and requires a recent browser activation too.
    const closest = Function.prototype.call.bind(Element.prototype.closest)
    const attribute = Function.prototype.call.bind(Element.prototype.getAttribute)
    window.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return
      const link = closest(event.target, 'a[href]')
      if (!link) return
      const href = attribute(link, 'href')
      if (!href || href.startsWith('#')) return
      event.preventDefault()
      if (event.isTrusted && href.length <= 4096) requestLink(href)
    }, true)
    document.write(data)
    document.close()
  }
  window.parent.postMessage('tagmoth:ready', location.origin, [channel.port2])
}
</script>`

const policy = [
  "sandbox allow-scripts", "frame-ancestors 'self'", "default-src 'none'",
  "script-src 'unsafe-inline'", "style-src 'unsafe-inline'", "img-src data:",
  "font-src data:", "media-src data:", "connect-src 'none'", "frame-src 'none'",
  "worker-src 'none'", "object-src 'none'", "form-action 'none'", "base-uri 'none'",
].join('; ')

export function sandboxResponse() {
  return new Response(runner, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': policy,
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), display-capture=(), fullscreen=(), payment=(), usb=(), serial=(), clipboard-read=(), clipboard-write=(), accelerometer=(), gyroscope=(), magnetometer=(), web-share=(), publickey-credentials-get=()',
    'X-Content-Type-Options': 'nosniff',
    'X-DNS-Prefetch-Control': 'off',
    'X-Robots-Tag': 'noindex',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  } })
}
