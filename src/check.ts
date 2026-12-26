import type { PageMode } from './limits'
import { destination } from './Outbound'

export type Finding = { title: string; fix: string; interactive?: boolean }

const plural = (n: number, one: string, many: string) => n === 1 ? one : n + ' ' + many
const embedded = (value: string | null) => !value || /^\s*(data:|#|$)/i.test(value)

// Explains what the viewer will remove or block, before anyone publishes.
// DOMParser documents are inert: nothing loads and no script runs.
export function checkPage(source: string, mode: PageMode): Finding[] {
  if (!source.trim()) return []
  const page = new DOMParser().parseFromString(source, 'text/html')
  const all = (selector: string) => [...page.querySelectorAll(selector)]
  const found: Finding[] = []
  const styles = all('style').map(style => style.textContent).join('\n')
  const scripts = all('script:not([src])').map(script => script.textContent).join('\n')

  const handlers = all('*').some(element => element.getAttributeNames().some(name => name.startsWith('on')))
  if (mode === 'static') {
    if (all('script').length || handlers) found.push({ title: 'JavaScript is turned off', interactive: true,
      fix: 'Static pages show HTML and CSS only. Switch to Interactive to run your scripts.' })
    const removed = [...new Set(all('svg, canvas, video, audio, button, input, select, textarea').map(element => element.localName))]
    if (removed.length) found.push({ title: 'Static pages leave out ' + removed.map(name => '<' + name + '>').join(', '), interactive: true,
      fix: 'Switch to Interactive to keep them.' })
  }

  const images = all('img').filter(image => !embedded(image.getAttribute('src'))).length
  const backgrounds = /url\(\s*['"]?\s*(?!data:|#)[^)'"\s]/i.test(styles.replace(/@import[^;]+;/gi, '').replace(/@font-face\s*{[^}]*}/gi, ''))
  if (images || backgrounds) found.push({
    title: images ? plural(images, 'An image will not load', 'images will not load') : 'A background image will not load',
    fix: 'Pages cannot fetch files from other addresses. Save the picture, then use Add picture to put it inside the HTML.' })
  if (all('link[rel~="stylesheet" i][href]').some(link => !embedded(link.getAttribute('href'))) ||
      /@import/i.test(styles) || /@font-face\s*{[^}]*url\(\s*['"]?\s*(?!data:)/i.test(styles)) {
    found.push({ title: 'A linked stylesheet or web font will not load',
      fix: 'Paste the CSS into a <style> tag, and use fonts that are already on people’s devices.' })
  }
  const external = all('script[src]').filter(script => !embedded(script.getAttribute('src'))).length
  if (mode === 'interactive' && external) found.push({
    title: plural(external, 'An external script will not load', 'external scripts will not load'),
    fix: 'Libraries such as Tailwind or React from a CDN are blocked. Paste the code into the file instead.' })
  if (all('iframe, object, embed').length) found.push({ title: 'Embedded frames will not load',
    fix: 'Videos and maps cannot be embedded. Add a link to them instead.' })
  if (all('form').some(form => form.hasAttribute('action') || form.hasAttribute('method'))) found.push({ title: 'Forms cannot be sent',
    fix: 'Use a mailto: link so people can write to you.' })
  if (mode === 'interactive') {
    if (/\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource)/.test(scripts)) found.push({ title: 'Network requests will fail',
      fix: 'Scripts cannot load data from the web. Put the data in the file.' })
    if (/\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/.test(scripts)) found.push({ title: 'Browser storage is blocked',
      fix: 'Reading it stops the script with an error. Keep values in variables instead.' })
  }
  const links = all('a[href]').filter(link => {
    const href = link.getAttribute('href')
    return !(mode === 'interactive' && href?.startsWith('#')) && !destination(href)
  }).length
  if (links) found.push({ title: plural(links, 'A link will not open', 'links will not open'),
    fix: mode === 'static' && all('a[href^="#"]').length
      ? 'Use full https://, mailto: or tel: addresses. Links within the page need Interactive.'
      : 'Use full https://, mailto: or tel: addresses.' })
  return found
}
