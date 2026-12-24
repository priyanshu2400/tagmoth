import { useEffect, useRef } from 'react'
import { EditorView, keymap, lineNumbers, drawSelection, placeholder } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { html } from '@codemirror/lang-html'
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { Transaction } from '@codemirror/state'

const colors = HighlightStyle.define([
  { tag: [tags.tagName, tags.angleBracket], color: '#ac3060' },
  { tag: [tags.className, tags.attributeName, tags.propertyName], color: '#633acc' },
  { tag: [tags.string, tags.attributeValue], color: '#05765d' },
  { tag: [tags.number, tags.unit, tags.color, tags.atom], color: '#155eac' },
  { tag: [tags.comment, tags.documentMeta], color: '#767b8a' },
])

export function Editor({ source, onEdit }: { source: string; onEdit: (v: string) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const current = useRef<EditorView | null>(null)

  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: source,
      extensions: [
        html(), lineNumbers(), history(), drawSelection(),
        placeholder('Paste your code here…'),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        syntaxHighlighting(colors),
        EditorView.contentAttributes.of({ 'aria-label': 'HTML source', spellcheck: 'false' }),
        EditorView.updateListener.of(update => {
          if (update.docChanged && update.transactions.some(t => !t.annotation(Transaction.remote))) {
            onEdit(update.state.doc.toString())
          }
        }),
      ],
    })
    current.current = view
    return () => view.destroy()
  }, [])

  useEffect(() => {
    const view = current.current
    if (view && view.state.doc.toString() !== source) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: source },
        selection: { anchor: 0 },
        annotations: Transaction.remote.of(true),
      })
      view.scrollDOM.scrollTo(0, 0)
    }
  }, [source])
  return <div className="editor" ref={host} />
}
