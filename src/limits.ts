const maxMiB = 1
export const maxBytes = maxMiB * 1024 * 1024
export const maxSizeLabel = `${maxMiB} MiB`
export const lifetimes = { '1h': 3600, '24h': 86400, '7d': 604800 }
export type Lifetime = keyof typeof lifetimes
export type PageMode = 'static' | 'interactive'
