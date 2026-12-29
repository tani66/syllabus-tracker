import { loadActivity, streak } from '../activity'
import { api, today } from '../api'
import { useLang } from '../i18n'
import { Empty, Legend, LoadState, Mastery, MonthGrid, Spread, useLoad } from '../ui'

/** Left page: how far each subject is. Right page: on which days you studied. */
export default function ProgressView({ goBooks }: { goBooks: () => void }) {
  const { t } = useLang()
  const { data, error, loading, reload } = useLoad(async () => {
    const [progress, activity] = await Promise.all([api.progress(), loadActivity()])
    return { progress, activity }
  })
  if (!data) return <Spread title={t.tabProgress} left={<LoadState loading={loading} error={error} onRetry={reload} />} right={null} />

  const { progress, activity } = data
  const days = streak(activity)
  const left = progress.total === 0
    ? <Empty title={t.emptyBooksTitle} text={t.emptyProgress}><button className="btn primary" onClick={goBooks}>{t.addBook}</button></Empty>
    : (
      <>
        {progress.subjects.map(s => (
          <section key={s.subject} className="stack tight">
            <div className="row"><h2>{s.subject}</h2><span className="num">{s.percent}%</span></div>
            <Mastery counts={[s.notStarted, s.read, s.revision1, s.revision2]} />
          </section>
        ))}
        <Legend />
      </>
    )

  return (
    <Spread title={t.tabProgress} aside={progress.total > 0 && <span className="aside num">{progress.percent}% {t.studied}</span>} left={left}
      rightHead={days ? <p className="figure"><strong>{days}</strong> {t.streakDays(days)}</p> : <p className="lead">{t.streakZero}</p>}
      right={<MonthGrid start={today()} count={iso => activity.get(iso) ?? 0} />} />
  )
}
