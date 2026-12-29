import { ArrowLeftIcon, CheckIcon, NotePencilIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { api, type Status, type Topic } from '../api'
import { useLang } from '../i18n'
import { isLink } from '../store'
import { LoadState, Mastery, Spread, countBy, errorText, percent, useDialog, useLoad, useUpright } from '../ui'

/** The colour says which status it is; the name is in every label. */
const mark = (s: Status) => <span className={`mark m${s}`}>{s > 0 && <CheckIcon size={14} weight="bold" />}</span>

const savedMode = () => { const n = Number(localStorage.getItem('markAs')); return (n === 2 || n === 3 ? n : 1) as Status }

/** The book's contents, a summary of it, and the chosen topic. */
export default function BookDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const { t } = useLang()
  const dialog = useDialog()
  const { data: book, error, loading, reload } = useLoad(() => api.book(id), [id])
  const [topicId, setTopicId] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [mode, setMode] = useState(savedMode) // what a tap on a topic marks it as; kept until another is chosen
  const upright = useUpright()

  const run = async (p: Promise<unknown>) => {
    setErr(null)
    try { await p; await reload(); return true }
    catch (e) { setErr(errorText(e)); return false }
  }

  const back = <button className="icon-btn" onClick={onBack} aria-label={t.back}><ArrowLeftIcon size={20} /></button>
  if (!book) return <Spread title={back} left={<LoadState loading={loading} error={error} onRetry={reload} />} right={null} />

  const all = book.chapters.flatMap(c => c.topics)
  const topic = all.find(x => x.id === topicId)
  const counts = countBy(all)
  const labels = [t.s0, t.s1, t.s2, t.s3]

  const rename = async () => {
    const title = await dialog.ask(t.bookTitle, book.title); if (!title) return
    const subject = await dialog.ask(t.subject, book.subject)
    run(api.updateBook(book.id, title, subject ?? book.subject))
  }
  const remove = async () => {
    if (await dialog.confirm(`${t.delete}: ${book.title}?`)) api.deleteBook(book.id).then(onBack, e => setErr(errorText(e)))
  }

  const choose = (s: Status) => { setMode(s); try { localStorage.setItem('markAs', String(s)) } catch { /* only kept until the app closes */ } }
  const picker = all.length > 0 && !editing && (
    <div className="mark-as" role="group" aria-label={t.markHint}>
      <small>{t.markHint}</small>
      <div>
        {([1, 2, 3] as Status[]).map(s => (
          <button key={s} className={`m${s}`} aria-pressed={mode === s} onClick={() => choose(s)}>
            {mark(s)}{labels[s]}
          </button>
        ))}
      </div>
    </div>
  )

  const left = (
    <>
      <div className="row">
        <span className="muted">{t.topicsN(all.length)}</span>
        <button className="text-btn" aria-pressed={editing} onClick={() => { setEditing(!editing); setTopicId(null) }}>{editing ? t.done : t.edit}</button>
      </div>
      {err && <p className="late" role="alert">{err}</p>}
      {book.chapters.map((ch, ci) => (
        <section key={ch.id} className="chapter">
          <div className="row">
            <h2>{ci + 1}. {ch.title}</h2>
            {editing && (
              <span className="nowrap">
                <button className="icon-btn" aria-label={`${t.edit}: ${ch.title}`} onClick={async () => { const v = await dialog.ask(t.chapter, ch.title); if (v) run(api.renameChapter(ch.id, v)) }}><PencilSimpleIcon size={18} /></button>
                <button className="icon-btn" aria-label={`${t.delete}: ${ch.title}`} onClick={async () => { if (await dialog.confirm(`${t.delete}: ${ch.title}?`)) run(api.deleteChapter(ch.id)) }}><TrashIcon size={18} /></button>
              </span>
            )}
          </div>
          <ul className="toc">
            {ch.topics.map(tp => (
              <li key={tp.id} className={tp.id === topicId ? 'on' : ''}>
                <button className="toc-row" aria-label={`${tp.title}: ${labels[tp.status]}`} aria-pressed={editing ? undefined : tp.status === mode}
                  onClick={() => (editing ? setTopicId(tp.id) : run(api.tick(tp.id, mode)))}>
                  {mark(tp.status)}
                  <span className="grow">{tp.title}</span>
                </button>
                <button className={`icon-btn note-btn ${tp.notes || tp.link ? 'has-note' : ''}`} aria-label={`${t.notes}: ${tp.title}`} onClick={() => setTopicId(tp.id)}>
                  <NotePencilIcon size={20} weight={tp.notes || tp.link ? 'fill' : 'regular'} />
                </button>
              </li>
            ))}
          </ul>
          {editing && <button className="text-btn" onClick={async () => { const v = await dialog.ask(t.addTopic); if (v) run(api.addTopic(ch.id, v)) }}><PlusIcon size={16} />{t.addTopic}</button>}
        </section>
      ))}
      {(editing || book.chapters.length === 0) && (
        <button className="btn" onClick={async () => { const v = await dialog.ask(t.addChapter); if (v) run(api.addChapter(book.id, v)) }}><PlusIcon size={18} />{t.addChapter}</button>
      )}
      {editing && (
        <div className="row start">
          <button className="btn" onClick={rename}><PencilSimpleIcon size={18} />{t.bookTitle}</button>
          <button className="btn danger" onClick={remove}><TrashIcon size={18} />{t.delete}</button>
        </div>
      )}
    </>
  )

  const right = topic ? (
    <TopicPanel key={topic.id} topic={topic} labels={labels} onClose={() => setTopicId(null)}
      onStatus={s => run(api.setStatus(topic.id, s))}
      onSave={d => run(api.updateTopic(topic.id, d))}
      onDelete={async confirmed => { if (await dialog.confirm(`${t.delete}: ${topic.title}?`)) { confirmed(); if (await run(api.deleteTopic(topic.id))) setTopicId(null) } }} />
  ) : null

  const top = !topic && (
    <>
      <p className="figure"><strong>{percent(all.length - counts[0], all.length)}%</strong> {t.studied}<span className="todo">{t.s0} <b>{counts[0]}</b></span></p>
      <Mastery counts={counts} />
      {upright && picker}
    </>
  )

  return (
    <Spread sheet={!!topic} sheetOnly left={left} top={top} bar={!upright && picker} right={right}
      title={<>{back}<span>{book.title}</span></>} />
  )
}

function TopicPanel({ topic, labels, onClose, onStatus, onSave, onDelete }: {
  topic: Topic; labels: string[]; onClose: () => void; onStatus: (s: Status) => Promise<boolean>
  onSave: (d: { title: string; notes: string; link: string }) => Promise<boolean>; onDelete: (confirmed: () => void) => void
}) {
  const { t } = useLang()
  const [title, setTitle] = useState(topic.title)
  const [notes, setNotes] = useState(topic.notes ?? '')
  const [link, setLink] = useState(topic.link ?? '')
  const [saved, setSaved] = useState(false)
  const changed = title.trim() !== topic.title || notes.trim() !== (topic.notes ?? '') || link.trim() !== (topic.link ?? '')

  // whatever is typed is also saved by itself: after a short pause, and when the page closes
  const keep = useRef(() => {})
  const deleted = useRef(false)
  useEffect(() => {
    const ready = !deleted.current && changed && title.trim() && (!link.trim() || isLink(link.trim()))
    keep.current = ready ? () => { keep.current = () => {}; onSave({ title, notes, link }).then(ok => { if (ok) setSaved(true) }) } : () => {}
  })
  useEffect(() => { const timer = setTimeout(() => keep.current(), 900); return () => clearTimeout(timer) }, [title, notes, link])
  useEffect(() => {
    const onHide = () => { if (document.hidden) keep.current() }
    document.addEventListener('visibilitychange', onHide)
    return () => { document.removeEventListener('visibilitychange', onHide); if (!deleted.current) keep.current() }
  }, [])

  return (
    <form className="panel topic-form" onSubmit={async e => {
      e.preventDefault()
      keep.current = () => {} // saved here, so not once more when the page closes
      if (!changed || await onSave({ title, notes, link })) onClose()
    }}>
      <div className="panel-head">
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t.back}><ArrowLeftIcon size={20} /></button>
        <input className="title-input" value={title} onChange={e => setTitle(e.target.value)} maxLength={300} required aria-label={t.topic} />
      </div>
      <div className="panel-body stack">
      <div className="status-grid" role="radiogroup" aria-label={topic.title}>
        {labels.map((l, i) => (
          <button key={i} type="button" role="radio" aria-checked={topic.status === i} className={topic.status === i ? 'on' : ''} onClick={async () => { if (await onStatus(i as Status)) setSaved(true) }}>
            {mark(i as Status)}{l}
          </button>
        ))}
      </div>
      <label className="field notes"><span>{t.notes}</span><textarea rows={6} placeholder={t.optional} value={notes} onChange={e => { setNotes(e.target.value); setSaved(false) }} maxLength={4000} /></label>
      <label className="field link"><span>{t.link}</span><input type="url" value={link} onChange={e => { setLink(e.target.value); setSaved(false) }} maxLength={1000} placeholder={`https:// (${t.optional})`} /></label>
      {topic.link && /^https?:\/\//.test(topic.link) && <a href={topic.link} target="_blank" rel="noopener noreferrer">{t.openLink}</a>}
      </div>
      <div className="panel-foot">
        <button type="button" className="icon-btn" onClick={() => onDelete(() => { deleted.current = true })} aria-label={`${t.delete}: ${topic.title}`}><TrashIcon size={20} /></button>
        {saved && !changed && <span role="status" className="muted">{t.saved}</span>}
        <button className="btn primary" disabled={!title.trim()}>{t.save}</button>
      </div>
    </form>
  )
}
