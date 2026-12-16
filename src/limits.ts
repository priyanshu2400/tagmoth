export const maxBytes = 128 * 1024
export const lifetimes = { '1h': 3600, '24h': 86400, '7d': 604800 }
export type Lifetime = keyof typeof lifetimes
