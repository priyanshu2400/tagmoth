import invitation from './example.html?raw'
import palette from './templates/palette.html?raw'
import game from './templates/cloud-hop.html?raw'
import timer from './templates/timer.html?raw'
import { maxSizeLabel } from './limits'
import portfolio from './templates/portfolio.html?raw'
import menu from './templates/menu.html?raw'
import journal from './templates/journal.html?raw'
import resume from './templates/resume.html?raw'
import report from './templates/report.html?raw'
import alps from './templates/alps.webp?inline'
import portrait from './templates/maya.webp?inline'
import pastry from './templates/pastry.webp?inline'

export const templates = [
  { slug: 'portfolio', title: 'Personal portfolio', html: portfolio.replace('{{image}}', portrait),
    prompt: 'Design a portfolio for [name], a [role] based in [city]. Include an introduction, two recent projects and a contact line. Use a lilac palette and expressive type.' },
  { slug: 'timer', title: 'Focus timer', html: timer, interactive: true,
    prompt: 'Build a focus timer with [minutes] of work and a short break. Include start, pause and reset controls, a progress ring and a playful mascot.' },
  { slug: 'invitation', title: 'Event invitation', html: invitation,
    prompt: 'Make a concert poster for [event] at [venue] on [date and time]. Use warm colors, CSS landscape shapes and bold typography. Include directions in plain text.' },
  { slug: 'palette', title: 'Color palette', html: palette, interactive: true,
    prompt: 'Create a color palette generator inspired by [theme]. Show five swatches and hex values with a button to generate another palette.' },
  { slug: 'menu', title: 'Café menu', html: menu.replace('{{image}}', pastry),
    prompt: 'Create a café menu for [name] using [items and prices]. Include opening hours, location and buttons for [Instagram URL], [WhatsApp URL] and [order email]. Use a warm cream background and dark green headings.' },
  { slug: 'cloud-hop', title: 'Cloud Hop', html: game, interactive: true,
    prompt: 'Create a pixel art platform game set in [world]. Make a character jump across gaps and collect coins. Support touch and Space, with a score and a replay button.' },
  { slug: 'report', title: 'Quarterly report', html: report,
    prompt: 'Turn these figures into a quarterly report with one headline metric, a CSS bar chart with labels and three concise findings. Here is the data: [figures].' },
  { slug: 'resume', title: 'Digital résumé', html: resume,
    prompt: 'Create a concise one-page résumé from [experience, education and skills]. Use an editorial layout with thin dividers and a print-friendly style.' },
  { slug: 'alpine-days', title: 'Travel journal', html: journal.replace('{{image}}', alps),
    prompt: 'Create a travel journal for [trip]. Include a cover, an itinerary and practical notes. Use warm sunset colors and hand-crafted CSS shapes.' },
]

export function findTemplate(slug: string | null) {
  return templates.find(template => template.slug === slug)
}

export function promptFor(template: typeof templates[number]) {
  const mode = template.interactive
    ? 'Use inline JavaScript for local interactions. Avoid storage, API calls and imports.'
    : 'Use static HTML and CSS only, without scripts.'
  return template.prompt + ` Return only a single responsive HTML document up to ${maxSizeLabel}. Embed the CSS in a style tag. Use system fonts. ${mode} For contact buttons use ordinary anchor tags with absolute HTTPS, mailto: or tel: links. Avoid forms, external files, SVG and remote images.`
}
