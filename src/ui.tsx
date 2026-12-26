import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, Monitor, Moon, Sun, X } from 'lucide-react'
import { useTheme } from './theme'

export function Brand() {
  return <a className="brand" href="/"><img src="/mark.svg" alt="" width="36" height="30" /><span>Tagmoth</span></a>
}

export function Modal({ title, close, wide = false, children }: {
  title: string; close: () => void; wide?: boolean; children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} aria-label={title} className={wide ? 'wide' : undefined}
    onCancel={event => { event.preventDefault(); close() }}>
    <div className="dialog-heading"><h2 tabIndex={-1} autoFocus>{title}</h2>
      <button className="icon" aria-label="Close" onClick={close}><X /></button>
    </div>
    {children}
  </dialog>
}

export function CopyButton({ value, label, done = 'Copied', className = 'outline', icon = false, onCopy }: {
  value: string; label: string; done?: string; className?: string; icon?: boolean; onCopy?: () => void
}) {
  const [copied, setCopied] = useState(false)
  const text = copied ? done : label
  return <button type="button" className={icon ? 'icon' : className} title={icon ? text : undefined}
    aria-label={icon ? text : undefined} aria-live="polite" onClick={async () => {
      try {
        await navigator.clipboard.writeText(value)
        setCopied(true)
        onCopy?.()
        setTimeout(() => setCopied(false), 2000)
      } catch {
        window.prompt('Copy this text', value)
      }
    }}>{copied ? <Check /> : <Copy />}{!icon && text}</button>
}

export function ThemeButton() {
  const { theme, next } = useTheme()
  const Icon = { system: Monitor, light: Sun, dark: Moon }[theme]
  const label = 'Theme: ' + theme
  return <button type="button" className="icon" onClick={next} title={label} aria-label={label}><Icon /><span className="theme-label">{label}</span></button>
}

export function save(content: Blob, fileName: string) {
  const link = document.createElement('a')
  link.download = fileName
  link.href = URL.createObjectURL(content)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export const formatTime = (epoch: number) => new Date(epoch * 1000).toLocaleString(undefined, {
  dateStyle: 'medium', timeStyle: 'short',
})

export function timeLeft(epoch: number) {
  const minutes = Math.max(0, Math.round((epoch * 1000 - Date.now()) / 60000))
  const [value, unit] = minutes < 90 ? [minutes, 'minute'] as const : minutes < 2880
    ? [Math.round(minutes / 60), 'hour'] as const : [Math.round(minutes / 1440), 'day'] as const
  return new Intl.NumberFormat(undefined, { style: 'unit', unit, unitDisplay: 'long' }).format(value)
}
