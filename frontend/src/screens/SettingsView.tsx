import { MinusIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { api, today, type Exam } from '../api'
import { dayNumber } from '../day'
import { useLang } from '../i18n'
import { LoadState, MonthGrid, Spread, errorText, formatDate, useDialog, useLoad, usePhone } from '../ui'

/** The exams with their dates, and how many days are kept for revision. */
export default function SettingsView() {
  const { t, lang } = useLang()
  const dialog = useDialog()
  const { data: settings, error, loading, reload } = useLoad(api.settings)
  const [form, setForm] = useState<Exam | 'new' | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const run = async (p: Promise<unknown>) => {
    setErr(null)
    try { await p; await reload(); return true }
    catch (e) { setErr(errorText(e)); return false }
  }

  const examForm = (exam: Exam | null) => (
    <ExamForm key={exam?.id ?? 'new'} exam={exam} onCancel={settings?.exams.length ? () => setForm(null) : undefined}
      onSave={async (name, date) => { if (await run(api.saveExam(exam?.id ?? null, name, date))) setForm(null) }} />
  )

  const left = !settings ? <LoadState loading={loading} error={error} onRetry={reload} /> : (
    <section className="stack tight">
      <h2>{t.exams}</h2>
      {settings.exams.length > 1 && <small>{t.examNext}</small>}
      {settings.exams.length > 0 && (
        <ul className="list">
          {settings.exams.map(e => {
            const days = dayNumber(e.date) - dayNumber(today())
            const name = e.name || t.exam
            return (
              <li key={e.id}>
                {form !== 'new' && form?.id === e.id ? examForm(e) : (
                  <div className="exam-row">
                    <span className="grow"><span className="t-title">{name}</span><small>{formatDate(e.date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
                    <span className={days < 0 ? 'muted' : 'exam-days'}>{days < 0 ? t.examOver : t.inDays(days)}</span>
                    <span className="nowrap">
                      <button className="icon-btn" aria-label={`${t.edit}: ${name}`} onClick={() => setForm(e)}><PencilSimpleIcon size={18} /></button>
                      <button className="icon-btn" aria-label={`${t.delete}: ${name}`} onClick={async () => { if (await dialog.confirm(`${t.delete}: ${name}?`)) run(api.deleteExam(e.id)) }}><TrashIcon size={18} /></button>
                    </span>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {form === 'new' || !settings.exams.length ? examForm(null)
        : form === null && <button className="text-btn" onClick={() => setForm('new')}><PlusIcon size={16} />{t.setExamCta}</button>}
      {err && <p className="late" role="alert">{err}</p>}
    </section>
  )
  const days = settings?.revisionBufferDays ?? 0
  const right = settings && (
    <section className="row">
      <h2>{t.bufferDays}</h2>
      <span className="stepper">
        <button className="icon-btn" aria-label={t.fewer} disabled={days <= 0} onClick={() => run(api.saveRevisionDays(days - 1))}><MinusIcon size={18} /></button>
        <output className="num">{days}</output>
        <button className="icon-btn" aria-label={t.more} disabled={days >= 365} onClick={() => run(api.saveRevisionDays(days + 1))}><PlusIcon size={18} /></button>
      </span>
    </section>
  )

  return <Spread title={t.tabSettings} left={left} right={right} />
}

function ExamForm({ exam, onSave, onCancel }: { exam: Exam | null; onSave: (name: string, date: string) => void; onCancel?: () => void }) {
  const { t, lang } = useLang()
  const phone = usePhone()
  const [name, setName] = useState(exam?.name ?? '')
  const [date, setDate] = useState(exam?.date ?? '')
  // an exam that is over keeps its date when only its name is corrected
  const dateOk = date > today() || (!!date && date === exam?.date)

  return (
    <form className="stack exam-form" onSubmit={e => { e.preventDefault(); if (name.trim() && dateOk) onSave(name, date) }}>
      <label className="field"><span>{t.examName}</span>
        <input value={name} onChange={e => setName(e.target.value)} placeholder={t.examNameHint} maxLength={100} required />
      </label>
      {phone ? (
        // the date picker people already know from their phone
        <label className="field"><span>{t.examDate}</span>
          <input type="date" value={date} min={today(1)} onChange={e => setDate(e.target.value)} required />
        </label>
      ) : (
        <div className="field">
          <span>{t.examDate}{date && `: ${formatDate(date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}`}</span>
          <MonthGrid start={date || today()} selected={date} min={today(1)} onPick={setDate} />
        </div>
      )}
      {date && !dateOk && <p className="late" role="alert">{t.dateAhead}</p>}
      <div className="row start">
        <button className="btn primary" disabled={!name.trim() || !dateOk}>{exam ? t.save : t.setExamCta}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>{t.cancel}</button>}
      </div>
    </form>
  )
}
