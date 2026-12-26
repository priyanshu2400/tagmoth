import type { PageMode } from './limits'
import { maxSizeLabel } from './limits'

// The catalogue is small and loads with the page. Each document, with its
// embedded images, is a separate chunk that loads when someone opens it.
export type Template = {
  slug: string
  title: string
  summary: string
  mode: PageMode
  prompt: string
  thumbnail: string
  load: () => Promise<string>
}

const thumbnails = import.meta.glob<string>('./templates/thumbs/*.webp', { eager: true, query: '?url', import: 'default' })
const raw = (file: Promise<{ default: string }>) => file.then(module => module.default)
async function withImage(file: Promise<{ default: string }>, image: Promise<{ default: string }>) {
  const [html, source] = await Promise.all([raw(file), raw(image)])
  return html.replace('{{image}}', source)
}

const list: Omit<Template, 'thumbnail'>[] = [
  { slug: 'portfolio', title: 'Personal portfolio', mode: 'static', summary: 'Introduce yourself and give people a way to reach you.',
    load: () => withImage(import('./templates/portfolio.html?raw'), import('./templates/maya.webp?inline')),
    prompt: 'Design a portfolio for [name], a [role] based in [city]. Include an introduction, two recent projects and a contact line. Use a lilac palette and expressive type.' },
  { slug: 'timer', title: 'Focus timer', mode: 'interactive', summary: 'A 25-minute timer with breaks and a tomato.',
    load: () => raw(import('./templates/timer.html?raw')),
    prompt: 'Build a focus timer with [minutes] of work and a short break. Include start, pause and reset controls, a progress ring and a playful mascot.' },
  { slug: 'invitation', title: 'Event invitation', mode: 'static', summary: 'A poster with the what, where and when.',
    load: () => raw(import('./example.html?raw')),
    prompt: 'Make a concert poster for [event] at [venue] on [date and time]. Use warm colors, CSS landscape shapes and bold typography. Include directions in plain text.' },
  { slug: 'palette', title: 'Color palette', mode: 'interactive', summary: 'Press a button, get five colors that go together.',
    load: () => raw(import('./templates/palette.html?raw')),
    prompt: 'Create a color palette generator inspired by [theme]. Show five swatches and hex values with a button to generate another palette.' },
  { slug: 'menu', title: 'Café menu', mode: 'static', summary: 'Prices, opening hours and an order button.',
    load: () => withImage(import('./templates/menu.html?raw'), import('./templates/pastry.webp?inline')),
    prompt: 'Create a café menu for [name] using [items and prices]. Include opening hours, location and buttons for [Instagram URL], [WhatsApp URL] and [order email]. Use a warm cream background and dark green headings.' },
  { slug: 'cloud-hop', title: 'Cloud Hop', mode: 'interactive', summary: 'A complete pixel-art jumping game in one file.',
    load: () => raw(import('./templates/cloud-hop.html?raw')),
    prompt: 'Create a pixel art platform game set in [world]. Make a character jump across gaps and collect coins. Support touch and Space, with a score and a replay button.' },
  { slug: 'report', title: 'Quarterly report', mode: 'static', summary: 'One big number, a bar chart and the findings.',
    load: () => raw(import('./templates/report.html?raw')),
    prompt: 'Turn these figures into a quarterly report with one headline metric, a CSS bar chart with labels and three concise findings. Here is the data: [figures].' },
  { slug: 'resume', title: 'Digital résumé', mode: 'static', summary: 'One page of experience that also prints well.',
    load: () => raw(import('./templates/resume.html?raw')),
    prompt: 'Create a concise one-page résumé from [experience, education and skills]. Use an editorial layout with thin dividers and a print-friendly style.' },
  { slug: 'alpine-days', title: 'Travel journal', mode: 'static', summary: 'A cover picture and the story of a trip.',
    load: () => withImage(import('./templates/journal.html?raw'), import('./templates/alps.webp?inline')),
    prompt: 'Create a travel journal for [trip]. Include a cover, an itinerary and practical notes. Use warm sunset colors and hand-crafted CSS shapes.' },
]

export const templates: Template[] = list.map(item =>
  ({ ...item, thumbnail: thumbnails[`./templates/thumbs/${item.slug}.webp`] }))

export function findTemplate(slug: string | null | undefined) {
  return templates.find(template => template.slug === slug)
}

export function promptFor(template: Template) {
  const mode = template.mode === 'interactive'
    ? 'Use inline JavaScript for local interactions. Avoid storage, API calls and imports.'
    : 'Use static HTML and CSS only, without scripts.'
  return template.prompt + ` Return only a single responsive HTML document up to ${maxSizeLabel}. Embed the CSS in a style tag. Use system fonts. ${mode} For contact buttons use ordinary anchor tags with absolute HTTPS, mailto: or tel: links. Avoid forms, external files, SVG and remote images.`
}
