import { MinusIcon, PlusIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { api, today, type Settings } from '../api'
import { useLang } from '../i18n'
import { LoadState, MonthGrid, Spread, errorText, formatDate, useLoad, usePhone } from '../ui'

/** Every choice is saved as soon as it is made. */
export default function SettingsView() {
  const { t, lang } = useLang()
  const { data, error, loading, reload } = useLoad(api.settings)
  const phone = usePhone()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => { if (data) setSettings({ examDate: data.examDate, revisionBufferDays: data.revisionBufferDays }) }, [data])

  async function save(next: Settings) {
    const before = settings
    setSettings(next); setErr(null)
    try { await api.saveSettings(next) }
    catch (e) { setSettings(before); setErr(errorText(e)) }
  }

  const left = !settings ? <LoadState loading={loading} error={error} onRetry={reload} /> : (
    <section className="stack tight">
      <div className="row">
        <h2>{t.examDate}</h2>
        {settings.examDate && !phone && <span>{formatDate(settings.examDate, lang, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
      </div>
      {phone ? (
        // half a phone is too narrow to hit single days, so the phone's own date picker opens
        <input type="date" key={settings.examDate} defaultValue={settings.examDate ?? ''} min={today(1)} aria-label={t.examDate}
          onChange={e => { if (e.target.value >= today(1)) save({ ...settings, examDate: e.target.value }) }} />
      ) : (
        <MonthGrid start={settings.examDate ?? today()} selected={settings.examDate} min={today(1)} onPick={examDate => save({ ...settings, examDate })} />
      )}
      {settings.examDate && <button className="text-btn" onClick={() => save({ ...settings, examDate: null })}>{t.clearDate}</button>}
      {err && <p className="late" role="alert">{err}</p>}
    </section>
  )
  const right = settings && (
    <span className="stepper">
      <button className="icon-btn" aria-label={t.fewer} disabled={settings.revisionBufferDays <= 0} onClick={() => save({ ...settings, revisionBufferDays: settings.revisionBufferDays - 1 })}><MinusIcon size={18} /></button>
      <output className="num">{settings.revisionBufferDays}</output>
      <button className="icon-btn" aria-label={t.more} disabled={settings.revisionBufferDays >= 365} onClick={() => save({ ...settings, revisionBufferDays: settings.revisionBufferDays + 1 })}><PlusIcon size={18} /></button>
    </span>
  )

  return <Spread title={t.tabSettings} left={left} rightHead={settings && <h2>{t.bufferDays}</h2>} right={right} />
}
