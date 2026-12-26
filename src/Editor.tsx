import { useEffect, useRef, type RefObject } from 'react'
import { EditorView, keymap, lineNumbers, drawSelection, placeholder } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { html } from '@codemirror/lang-html'
import { openSearchPanel, search, searchKeymap } from '@codemirror/search'
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { EditorState, Transaction } from '@codemirror/state'

const colors = HighlightStyle.define([
  { tag: [tags.tagName, tags.angleBracket, tags.keyword], color: 'var(--code-tag)' },
  { tag: [tags.className, tags.attributeName, tags.propertyName], color: 'var(--code-name)' },
  { tag: [tags.string, tags.attributeValue], color: 'var(--code-text)' },
  { tag: [tags.number, tags.unit, tags.color, tags.atom], color: 'var(--code-value)' },
  { tag: [tags.comment, tags.documentMeta], color: 'var(--soft)' },
])

export type EditorHandle = { find: () => void; insert: (text: string) => void }

export function Editor({ source, onEdit, handle }: {
  source: string; onEdit: (v: string) => void; handle?: RefObject<EditorHandle | null>
}) {
  const host = useRef<HTMLDivElement>(null)
  const current = useRef<EditorView | null>(null)
  // The editor is created once. Always call the latest callback.
  const edit = useRef(onEdit)
  edit.current = onEdit

  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: source,
      extensions: [
        html(), lineNumbers(), history(), drawSelection(), search({ top: true }),
        EditorState.phrases.of({ next: 'Next', previous: 'Previous', all: 'Select all', 'match case': 'Match case', regexp: 'Regex',
          'by word': 'Whole word', replace: 'Replace', 'replace all': 'Replace all' }),
        placeholder('Paste your HTML here, or drop a file anywhere on this page.'),
        keymap.of([...searchKeymap, ...defaultKeymap, ...historyKeymap]),
        syntaxHighlighting(colors),
        EditorView.contentAttributes.of({ 'aria-label': 'HTML source', spellcheck: 'false' }),
        EditorView.updateListener.of(update => {
          if (update.docChanged && update.transactions.some(t => !t.annotation(Transaction.remote))) {
            edit.current(update.state.doc.toString())
          }
        }),
      ],
    })
    current.current = view
    if (handle) handle.current = {
      find: () => openSearchPanel(view),
      insert(text) {
        const { from, to } = view.state.selection.main
        const code = view.state.doc.toString()
        // Before anyone has placed the cursor, add to the end of the page.
        const end = code.search(/\s*<\/(main|body)>/i)
        const at = from || to ? { from, to } : { from: end < 0 ? code.length : end }
        const insert = at.from ? '\n' + text : text
        view.dispatch({ changes: { ...at, insert }, selection: { anchor: at.from + insert.length } })
      },
    }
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
