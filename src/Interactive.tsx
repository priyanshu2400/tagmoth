import { useLayoutEffect, useRef, useState } from 'react'
import { Play, ShieldCheck, Square } from 'lucide-react'
import { useOutbound } from './Outbound'

// Mount a fresh frame only after an explicit Run. Stop unmounts the entire
// document. The opaque frame creates its own port so a navigation cannot
// receive the snapshot through a wildcard postMessage.
export function InteractiveFrame({ source }: { source: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [failed, setFailed] = useState(false)
  const { requestLink, dialog } = useOutbound()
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
    }
    window.addEventListener('message', ready)
    return () => {
      clearTimeout(timeout)
      port?.close()
      window.removeEventListener('message', ready)
    }
  }, [source, requestLink])
  if (failed) return <p role="alert">The sandbox could not start. Stop and try again.</p>
  return <>
    <iframe ref={frame} title="Interactive page" sandbox="allow-scripts" src="/sandbox" referrerPolicy="no-referrer" />
    {dialog}
  </>
}

export function RunButton({ running, toggle, preview = false }: {
  running: boolean; toggle: () => void; preview?: boolean
}) {
  return <button type="button" onClick={toggle} className={running ? 'stop-run' : 'primary start-run'}>
    {running ? <><Square /> Stop</> : <><Play />{preview ? 'Run preview' : 'Run interactive page'}</>}
  </button>
}

export function InteractivePage({ source, title }: { source: string; title?: string }) {
  const [running, setRunning] = useState(false)
  const action = <RunButton running={running} toggle={() => setRunning(!running)} />
  if (running) return <>
    <div className="run-strip"><span><ShieldCheck /> Running in a sandbox</span>{action}</div>
    <InteractiveFrame source={source} />
  </>
  return <section className="run-gate">
    <div>
      <div className="run-symbol"><Play /></div>
      <h1>{title || 'Interactive page'}</h1>
      <p>This page uses JavaScript from its creator. Only run it if you trust the source. Keep passwords and personal details out of the page.</p>
      {action}
    </div>
  </section>
}
