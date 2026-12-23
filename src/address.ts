export type ShareDetails = { title: string; description: string }

const reserved = new Set([
  'admin', 'api', 'app', 'assets', 'about', 'create', 'docs', 'editor', 'examples',
  'help', 'login', 'manage', 'privacy', 'report', 'sandbox', 'support', 'tagmoth', 'terms',
])

export function slugError(slug: string) {
  if (slug.length < 3 || slug.length > 48 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return 'Use 3–48 lowercase letters or numbers, separated by single hyphens.'
  }
  if (reserved.has(slug)) return 'This address is reserved. Try another.'
  return ''
}
