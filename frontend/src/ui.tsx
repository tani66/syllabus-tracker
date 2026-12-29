import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { today, type Topic } from './api'
import { useLang } from './i18n'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const errorText = (e: unknown) => String((e as Error)?.message ?? e)
export const percent = (done: number, total: number) => (total ? Math.round((100 * done) / total) : 0)

/** Load data with loading / error state. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(() => {
    setLoading(true); setError(null)
    return fn().then(setData).catch(e => setError(errorText(e))).finally(() => setLoading(false))
  }, deps)
  useEffect(() => { reload() }, [reload])
  return { data, error, loading, reload }
}

export function LoadState({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  const { t } = useLang()
  if (error) return (
    <div className="empty" role="alert">
      <h2>{t.error}</h2>
      <p>{error}</p>
      <button className="btn" onClick={onRetry}>{t.retry}</button>
    </div>
  )
  if (!loading) return null
  return <div className="stack" aria-busy="true" aria-label={t.loading}>{[70, 90, 80, 60].map(w => <div key={w} className="skel" style={{ width: `${w}%` }} />)}</div>
}

function mediaHook(query: string) {
  const media = window.matchMedia(query)
  const subscribe = (cb: () => void) => { media.addEventListener('change', cb); return () => media.removeEventListener('change', cb) }
  return () => useSyncExternalStore(subscribe, () => media.matches)
}
export const usePhone = mediaHook('(max-width: 860px)')
/** A phone held upright, where the summary stays in view (see Spread). */
export const useUpright = mediaHook('(max-width: 860px) and (min-height: 480px)')

/** One screen: a fixed header, and below it the content in one scroll. `top` is the summary,
    `left` the main list, `right` what belongs beside it. A wide window shows two columns; a phone
    shows them one below the other in that order. With `sheetOnly`, a phone shows `right` only
    while `sheet` is set, as a page of its own over the whole screen.
    `bar`, and on an upright phone `top` too, stand outside the scroll: nothing can move them or
    show through behind them. */
export function Spread({ title, aside, bar, top, left, right, sheet, sheetOnly }: {
  title: ReactNode; aside?: ReactNode; bar?: ReactNode; top?: ReactNode; left: ReactNode; right: ReactNode; sheet?: boolean; sheetOnly?: boolean
}) {
  const covered = usePhone() && !!sheet
  const upright = useUpright()
  const summary = top && <section className="top" inert={covered}>{top}</section>
  return (
    <div className={`screen ${sheet ? 'has-sheet' : ''}`}>
      <header className="page-head" inert={covered}><h1>{title}</h1>{aside}</header>
      {upright && summary}
      {bar && <div className="bar" inert={covered}>{bar}</div>}
      <div className="page-body">
        {!upright && summary}
        <div className="left" inert={covered}>{left}</div>
        {right && <div className={`right ${covered ? 'sheet' : ''} ${sheetOnly ? 'sheet-page' : ''}`}>{right}</div>}
      </div>
    </div>
  )
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return <div className="empty"><h2>{title}</h2>{text && <p>{text}</p>}{children}</div>
}

type Counts = [number, number, number, number]
export const countBy = (topics: Topic[]) => [0, 1, 2, 3].map(s => topics.filter(t => t.status === s).length) as Counts

/** Bar split by status: to study / studied / revision 1 / revision 2. */
export function Mastery({ counts }: { counts: Counts }) {
  return <div className="mastery" aria-hidden>{counts.map((n, i) => n > 0 && <i key={i} className={`m${i}`} style={{ flexGrow: n }} />)}</div>
}

export function Legend({ counts }: { counts?: Counts }) {
  const { t } = useLang()
  return (
    <div className="legend">
      {[t.s0, t.s1, t.s2, t.s3].map((l, i) => <span key={i}><i className={`m${i}`} />{l}{counts && <b>{counts[i]}</b>}</span>)}
    </div>
  )
}

const COVERS = ['#3c5f9e', '#a5382b', '#7a5510', '#2f4a4a', '#5d3a5a', '#4d5a2a']
export const coverColor = (id: number) => COVERS[Math.abs(id) % COVERS.length]

const toIso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export function formatDate(iso: string, lang: string, opts: Intl.DateTimeFormatOptions) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', opts)
}

/** One month printed on the page: a date picker (onPick) or a study calendar (count). */
export function MonthGrid({ start, selected, min, onPick, count }: {
  start: string; selected?: string | null; min?: string; onPick?: (iso: string) => void; count?: (iso: string) => number
}) {
  const { t, lang } = useLang()
  const [[year, month], setMonth] = useState(() => { const [y, m] = start.split('-').map(Number); return [y, m - 1] })
  const move = (n: number) => { const d = new Date(year, month + n, 1); setMonth([d.getFullYear(), d.getMonth()]) }
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7 // weeks start on Monday
  const days = new Date(year, month + 1, 0).getDate()
  const label = (iso: string) => formatDate(iso, lang, { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="month">
      <div className="row">
        <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label={t.prevMonth}><CaretLeftIcon size={18} /></button>
        <strong aria-live="polite">{formatDate(toIso(year, month, 1), lang, { month: 'long', year: 'numeric' })}</strong>
        <button type="button" className="icon-btn" onClick={() => move(1)} aria-label={t.nextMonth}><CaretRightIcon size={18} /></button>
      </div>
      <div className="month-grid">
        {/* 1 January 2024 was a Monday */}
        {Array.from({ length: 7 }, (_, i) => <span key={`w${i}`} className="weekday" aria-hidden>{formatDate(toIso(2024, 0, i + 1), lang, { weekday: 'narrow' })}</span>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const iso = toIso(year, month, i + 1)
          const isToday = iso === today() ? 'today' : ''
          if (onPick) return (
            <button key={iso} type="button" className={`day ${isToday} ${selected === iso ? 'picked' : ''}`} disabled={!!min && iso < min}
              aria-label={label(iso)} aria-pressed={selected === iso} onClick={() => onPick(iso)}>{i + 1}</button>
          )
          const n = count?.(iso) ?? 0
          return <span key={iso} className={`day lvl${n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3} ${isToday}`} role="img" aria-label={`${label(iso)}: ${t.topicsN(n)}`} title={t.topicsN(n)}>{i + 1}</span>
        })}
      </div>
    </div>
  )
}

// ---------- Questions appear as a slip of paper inside the book ----------

type Ask = { kind: 'ask' | 'confirm'; title: string; value: string; yes?: string }
interface DialogApi {
  ask: (title: string, value?: string) => Promise<string | null>
  /** `yes` names the button that goes ahead; without it, it says Delete. */
  confirm: (title: string, yes?: string) => Promise<boolean>
}
const DialogCtx = createContext<DialogApi>({ ask: async () => null, confirm: async () => false })
export const useDialog = () => useContext(DialogCtx)

export function DialogProvider({ children }: { children: ReactNode }) {
  const { t } = useLang()
  const ref = useRef<HTMLDialogElement>(null)
  const [req, setReq] = useState<Ask | null>(null)
  const [value, setValue] = useState('')
  const resolver = useRef<(v: string | null) => void>(() => {})

  useEffect(() => { if (req && !ref.current?.open) ref.current?.showModal() }, [req])

  const open = (r: Ask) => new Promise<string | null>(res => { resolver.current = res; setValue(r.value); setReq(r) })
  const close = (result: string | null) => {
    const resolve = resolver.current
    resolver.current = () => {}
    ref.current?.close()
    setReq(null)
    resolve(result)
  }
  const api: DialogApi = {
    ask: (title, v = '') => open({ kind: 'ask', title, value: v }),
    confirm: async (title, yes) => (await open({ kind: 'confirm', title, value: '', yes })) !== null,
  }

  return (
    <DialogCtx.Provider value={api}>
      {children}
      <dialog ref={ref} className="slip" aria-label={req?.title} onCancel={e => { e.preventDefault(); close(null) }}
        onClick={e => { if (e.target === ref.current) close(null) }}>
        {req && (
          <form className="stack" onSubmit={e => { e.preventDefault(); if (req.kind === 'confirm') close('yes'); else if (value.trim()) close(value.trim()) }}>
            <h2>{req.title}</h2>
            {req.kind === 'ask' && <input autoFocus value={value} onChange={e => setValue(e.target.value)} maxLength={300} aria-label={req.title} />}
            <div className="row end">
              <button type="button" className="btn" onClick={() => close(null)}>{t.cancel}</button>
              <button type="submit" className={`btn ${req.kind === 'confirm' ? 'danger' : 'primary'}`} disabled={req.kind === 'ask' && !value.trim()}>
                {req.kind === 'confirm' ? req.yes ?? t.delete : t.save}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </DialogCtx.Provider>
  )
}
