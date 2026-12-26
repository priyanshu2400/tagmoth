import { useState } from 'react'

const key = 'tagmoth.theme'
const themes = ['system', 'light', 'dark'] as const
export type Theme = typeof themes[number]

// public/theme.js applies the saved choice before the first paint.
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) || 'system')
  function next() {
    const value = themes[(themes.indexOf(theme) + 1) % themes.length]
    if (value === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = value
    try {
      if (value === 'system') localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    } catch { /* The choice still applies until the page closes. */ }
    setTheme(value)
  }
  return { theme, next }
}
