import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Play, ShieldCheck, Square } from 'lucide-react'
import { useOutbound } from './Outbound'

// Mount a fresh frame for each run. Stop unmounts the entire
// document. The opaque frame creates its own port so a navigation cannot
// receive the snapshot through a wildcard postMessage.
export function InteractiveFrame({ source, preview = false, autoFocus = true }: { source: string; preview?: boolean; autoFocus?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [failed, setFailed] = useState(false)
  const { requestLink, dialog } = useOutbound(preview)
  useLayoutEffect(() => {
    let port: MessagePort | undefined
    const timeout = setTimeout(() => setFailed(true), 12000)
    function ready(event: MessageEvent) {
      if (!frame.current || event.source !== frame.current.contentWindow ||
          event.origin !== 'null' || event.data !== 'tagmoth:ready' || event.ports.length !== 1) return
      clearTimeout(timeout)
      window.removeEventListener('message', ready)
      port = event.ports[0]
      port.onmessage = event => requestLink(event.data)
      port.postMessage(source)
      if (autoFocus && !preview && document.activeElement === document.body) frame.current.focus({ preventScroll: true })
    }
    window.addEventListener('message', ready)
    return () => {
      clearTimeout(timeout)
      port?.close()
      window.removeEventListener('message', ready)
    }
  }, [source, requestLink, preview, autoFocus])
  if (failed) return <p role="alert">The sandbox could not start. Stop and try again.</p>
  return <>
    <iframe ref={frame} title="Interactive page" sandbox="allow-scripts" src="/sandbox" referrerPolicy="no-referrer" />
    {dialog}
  </>
}

export function RunButton({ running, toggle, preview = false }: {
  running: boolean; toggle: () => void; preview?: boolean
}) {
  return <button type="button" onClick={toggle} className={running ? 'outline stop-run' : 'primary start-run'}>
    {running ? <><Square />Stop</> : <><Play />{preview ? 'Run preview' : 'Restart'}</>}
  </button>
}

export function InteractivePage({ source, controls }: {
  source: string
  controls?: (stop?: () => void) => ReactNode
}) {
  const [running, setRunning] = useState(true)
  const action = <RunButton running={running} toggle={() => setRunning(!running)} />
  return <>
    {controls ? controls(running ? () => setRunning(false) : undefined) : <div className="run-strip">
      <span><ShieldCheck />{running ? 'Running in a sandbox' : 'Stopped'}</span>
      {action}
    </div>}
    {running ? <InteractiveFrame source={source} /> : <div className="stopped-page">
      <p role="status">Page stopped</p>
      {controls && action}
    </div>}
  </>
}
