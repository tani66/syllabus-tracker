import { ArrowLeftIcon, CameraIcon, ImagesIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { api, type ParsedChapter } from '../api'
import { useLang } from '../i18n'
import { readIndexPhoto } from '../ocr'
import { errorText } from '../ui'

type Step = 'details' | 'scan' | 'review'
const ORDER: Step[] = ['details', 'scan', 'review']

// a phone may close the browser while its camera is open, so an unfinished book is remembered
const DRAFT = 'book-draft'
function draft(): { title?: string; subject?: string; text?: string } {
  try { return JSON.parse(localStorage.getItem(DRAFT) ?? '{}') ?? {} } catch { return {} }
}

/** Adding a book, in three short steps. */
export default function AddBook({ onStart, onDone, onCancel }: { onStart: () => void; onDone: (id: number) => void; onCancel: () => void }) {
  const { t } = useLang()
  const [step, setStep] = useState<Step>('details')
  const [title, setTitle] = useState(() => draft().title ?? '')
  const [subject, setSubject] = useState(() => draft().subject ?? '')
  const [text, setText] = useState(() => draft().text ?? '')
  const [progress, setProgress] = useState<number | null>(null)
  const [chapters, setChapters] = useState<ParsedChapter[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    try {
      if (title || subject || text) localStorage.setItem(DRAFT, JSON.stringify({ title, subject, text })); else localStorage.removeItem(DRAFT)
    } catch { /* no room: only the draft is lost */ }
  }, [title, subject, text])

  /** Reads the photos one after the other, in the order they were chosen. */
  async function onPhotos(files: File[]) {
    if (!files.length) return
    setErr(null)
    try {
      for (const [i, file] of files.entries()) {
        const show = (pct: number) => setProgress((i * 100 + pct) / files.length)
        show(0)
        const out = await readIndexPhoto(file, show)
        setText(prev => (prev ? prev + '\n' : '') + out.trim())
      }
    } catch (e) { setErr(errorText(e)) }
    finally { setProgress(null) }
  }

  async function makeChecklist() {
    setBusy(true); setErr(null)
    try {
      const parsed = await api.parseIndex(text)
      setChapters(parsed.length ? parsed : [{ title: '', topics: [''] }])
      if (!parsed.length) setErr(t.nothingFound)
      setStep('review')
    } catch (e) { setErr(errorText(e)) }
    finally { setBusy(false) }
  }

  async function save() {
    setBusy(true); setErr(null)
    try {
      const clean = chapters
        .map(c => ({ title: c.title.trim(), topics: c.topics.map(x => x.trim()).filter(Boolean) }))
        .filter(c => c.title || c.topics.length)
      const { id } = await api.createBook(title.trim(), subject.trim(), clean)
      localStorage.removeItem(DRAFT)
      onDone(id)
    } catch (e) { setErr(errorText(e)); setBusy(false) }
  }

  const upd = (fn: (draft: ParsedChapter[]) => void) =>
    setChapters(prev => { const d = prev.map(c => ({ ...c, topics: [...c.topics] })); fn(d); return d })
  const back = () => { setErr(null); if (step === 'details') onCancel(); else setStep(ORDER[ORDER.indexOf(step) - 1]) }
  const topicCount = chapters.reduce((n, c) => n + c.topics.filter(x => x.trim()).length, 0)

  return (
    <div className="panel">
      <div className="panel-head">
        <button className={`icon-btn ${step === 'details' ? 'sheet-only' : ''}`} onClick={back} aria-label={t.back}><ArrowLeftIcon size={20} /></button>
        <h2>{step === 'details' ? t.addBook : step === 'scan' ? title : t.reviewChecklist}</h2>
      </div>
      <div className="panel-body stack">

      {step === 'details' && (
        <form id="book-details" className="stack" onSubmit={e => { e.preventDefault(); if (title.trim()) { onStart(); setStep('scan') } }}>
          <label className="field"><span>{t.bookTitle}</span>
            <input value={title} onChange={e => setTitle(e.target.value)} required maxLength={200} />
          </label>
          <label className="field"><span>{t.subject}</span>
            <input value={subject} onChange={e => setSubject(e.target.value)} maxLength={100} placeholder={t.subjectHint} />
          </label>
        </form>
      )}

      {step === 'scan' && (
        <>
          {progress === null ? (
            <section className="stack tight">
              <h2>{text ? t.addAnotherPhoto : t.addPhoto}</h2>
              <div className="photo-ways">
                <label className="drop camera"><CameraIcon size={28} /><strong>{t.takePhoto}</strong>
                  <input type="file" accept="image/*" capture="environment" className="sr-only"
                    onChange={e => { onPhotos([...e.target.files ?? []]); e.target.value = '' }} />
                </label>
                <label className="drop"><ImagesIcon size={28} /><strong>{t.uploadPhoto}</strong>
                  <input type="file" accept="image/*" multiple className="sr-only"
                    onChange={e => { onPhotos([...e.target.files ?? []]); e.target.value = '' }} />
                </label>
              </div>
              <small>{t.photoPrivacy}</small>
            </section>
          ) : (
            <div className="stack tight" aria-live="polite">
              <strong>{t.reading}</strong>
              <progress max={100} value={progress} />
              <small>{t.firstTimeNote}</small>
            </div>
          )}
          <label className="field"><span>{t.orPaste}</span>
            <textarea rows={6} value={text} onChange={e => setText(e.target.value)} />
          </label>
        </>
      )}

      {step === 'review' && (
        <>
          {chapters.map((c, ci) => (
            <div key={ci} className="stack tight">
              <div className="edit-row">
                <input className="chapter-input" value={c.title} placeholder={t.chapter} aria-label={t.chapter} onChange={e => upd(d => { d[ci].title = e.target.value })} />
                <button className="icon-btn" aria-label={`${t.delete}: ${c.title || t.chapter}`} onClick={() => upd(d => { d.splice(ci, 1) })}><XIcon size={18} /></button>
              </div>
              {c.topics.map((tp, ti) => (
                <div key={ti} className="edit-row sub">
                  <input value={tp} placeholder={t.topic} aria-label={t.topic} onChange={e => upd(d => { d[ci].topics[ti] = e.target.value })} />
                  <button className="icon-btn" aria-label={`${t.delete}: ${tp || t.topic}`} onClick={() => upd(d => { d[ci].topics.splice(ti, 1) })}><XIcon size={16} /></button>
                </div>
              ))}
              <button className="text-btn sub" onClick={() => upd(d => { d[ci].topics.push('') })}><PlusIcon size={16} />{t.addTopic}</button>
            </div>
          ))}
          <button className="text-btn" onClick={() => upd(d => { d.push({ title: '', topics: [''] }) })}><PlusIcon size={16} />{t.addChapter}</button>
        </>
      )}

      {err && <p className="late" role="alert">{err}</p>}
      </div>
      <div className="panel-foot">
        {step === 'details' && <button form="book-details" className="btn primary" disabled={!title.trim()}>{t.next}</button>}
        {step === 'scan' && <button className="btn primary" disabled={!text.trim() || busy || progress !== null} onClick={makeChecklist}>{t.makeChecklist}</button>}
        {step === 'review' && <button className="btn primary" disabled={busy || topicCount === 0} onClick={save}>{t.saveBook} ({t.topicsN(topicCount)})</button>}
      </div>
    </div>
  )
}
