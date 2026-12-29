import { useState } from 'react'
import { api, today } from '../api'
import { useLang } from '../i18n'
import { Empty, LoadState, Spread, errorText, formatDate, useLoad } from '../ui'

export default function Today({ goSettings, goBooks }: { goSettings: () => void; goBooks: () => void }) {
  const { t, lang } = useLang()
  const [err, setErr] = useState<string | null>(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [plan, revs, books] = await Promise.all([api.plan(), api.revisions(0), api.books()])
    return { plan, revs, hasTopics: books.some(b => b.total > 0) }
  })

  const run = async (p: Promise<unknown>) => {
    setErr(null)
    try { await p; await reload() }
    catch (e) { setErr(errorText(e)) }
  }

  const date = <span className="aside">{formatDate(today(), lang, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
  if (!data) return <Spread title={t.tabToday} aside={date} left={<LoadState loading={loading} error={error} onRetry={reload} />} right={null} />

  const { plan, revs, hasTopics } = data
  const planned = !plan.needsExamDate && !plan.examPassed

  let left
  if (!hasTopics) left = <Empty title={t.emptyBooksTitle} text={t.emptyBooksText}><button className="btn primary" onClick={goBooks}>{t.addBook}</button></Empty>
  else if (!planned) left = <Empty title={t.setExamCta} text={plan.examPassed ? t.examPassed : t.setExamFirst}><button className="btn primary" onClick={goSettings}>{t.setExamCta}</button></Empty>
  else if (!plan.today.length) left = <Empty title={t.allStudied} />
  else left = (
    <>
      <ul className="list">
        {plan.today.map(tp => (
          <li key={tp.id}>
            <label className="check-row">
              <input type="checkbox" checked={tp.status !== 0}
                onChange={e => run(api.setStatus(tp.id, e.target.checked ? 1 : 0))} />
              <span><span className="t-title">{tp.title}</span><small>{tp.chapter === 'Topics' ? tp.book : tp.chapter}</small></span>
            </label>
          </li>
        ))}
      </ul>
      {plan.doneToday >= plan.today.length ? <p className="well-done" role="status">{t.allDoneToday}</p>
        : plan.dailyTarget > 15 && <p className="muted">{t.heavy}</p>}
    </>
  )

  const top = hasTopics && planned && (
    <>
      <p className="figure"><strong>{plan.daysLeft}</strong> <span>{t.daysToExam(plan.daysLeft, plan.exam?.name ?? '')}</span></p>
      {plan.laterExams.length > 0 && (
        <ul className="later-exams">
          {plan.laterExams.slice(0, 3).map(e => <li key={e.id}><span>{e.name || t.exam}</span><b>{t.inDays(e.daysLeft)}</b></li>)}
        </ul>
      )}
    </>
  )
  const right = hasTopics && (
    <>
      <section className="stack tight">
        <h2>{t.revisionsDue}</h2>
        {revs.length === 0 ? <p className="muted">{t.noRevisions}</p> : (
          <ul className="list">
            {revs.map(r => (
              <li key={r.topicId} className="row">
                <span><span className="t-title">{r.title}</span>{r.overdue && <small className="late">{t.overdue}</small>}</span>
                <button className="btn small" onClick={() => run(api.revise(r.topicId))} aria-label={`${t.revDone}: ${r.title}`}>{t.revDone}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )

  return <Spread title={t.tabToday} aside={date} left={<>{left}{err && <p className="late" role="alert">{err}</p>}</>} top={top} right={right} />
}
