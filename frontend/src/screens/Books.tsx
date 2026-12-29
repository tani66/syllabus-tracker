import { PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { api } from '../api'
import { useLang } from '../i18n'
import { Empty, LoadState, Spread, coverColor, errorText, useLoad } from '../ui'
import AddBook from './AddBook'

export default function Books({ adding, setAdding, onOpen }: { adding: boolean; setAdding: (a: boolean) => void; onOpen: (id: number) => void }) {
  const { t } = useLang()
  const { data, error, loading, reload } = useLoad(api.books)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // A ready-made demo book (only topic names, no book content) so a new student can see how it works.
  async function addSample() {
    setBusy(true); setErr(null)
    try { onOpen((await api.createBook(t.sampleTitle, t.sampleSubject, t.sampleChapters)).id) }
    catch (e) { setErr(errorText(e)); setBusy(false) }
  }

  const left = (
    <>
      {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
      {data?.length === 0 && (
        <Empty title={t.emptyBooksTitle} text={t.emptyBooksText}>
          <button className="btn" disabled={busy} onClick={addSample}>{t.trySample}</button>
        </Empty>
      )}
      {!!data?.length && (
        <ul className="list">
          {data.map(b => (
            <li key={b.id}>
              <button className="book-row" onClick={() => onOpen(b.id)}>
                <span className="mini-cover" style={{ background: coverColor(b.id) }} aria-hidden>{(b.subject || b.title).trim().charAt(0).toUpperCase()}</span>
                <span className="grow">
                  <span className="t-title">{b.title}</span>
                  <progress max={b.total || 1} value={b.done} aria-label={t.studied} />
                </span>
                <span className="muted num">{b.done}/{b.total}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {err && <p className="late" role="alert">{err}</p>}
      {data && <button className="btn primary add-book" onClick={() => setAdding(true)}><PlusIcon size={20} weight="bold" />{t.addBook}</button>}
    </>
  )

  return <Spread title={t.tabBooks} sheet={adding} sheetOnly left={left}
    right={<AddBook onStart={() => setAdding(true)} onDone={onOpen} onCancel={() => setAdding(false)} />} />
}
