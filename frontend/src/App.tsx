import { BookIcon, BooksIcon, ChartBarIcon, GearSixIcon, MoonIcon, SunHorizonIcon, SunIcon } from '@phosphor-icons/react'
import { useLayoutEffect, useRef, useState, type TouchEvent } from 'react'
import Cover from './cover/Cover'
import type { View as Picture } from './cover/scene'
import Student from './cover/Student'
import { useLang } from './i18n'
import BookDetail from './screens/BookDetail'
import Books from './screens/Books'
import ProgressView from './screens/ProgressView'
import SettingsView from './screens/SettingsView'
import Today from './screens/Today'
import { useTheme } from './theme'
import { DialogProvider, reducedMotion, useUpright } from './ui'

type Tab = 'today' | 'books' | 'progress' | 'settings'
type View = { tab: Tab; bookId?: number; adding?: boolean }
const ORDER: Tab[] = ['today', 'books', 'progress', 'settings']
// behind the open book: his head and shoulders, reading along
const READER: Picture = { size: 0.8, x: 0.5, y: 0.42, calm: true }
/** How long the book takes to open, in ms: as long as the last `.opening` animation in index.css. */
const OPENING = 1750
const place = (v: View) => ORDER.indexOf(v.tab) * 2 + (v.bookId ? 1 : 0)

export default function App() {
  const { t, lang, setLang } = useLang()
  const { dark, toggle } = useTheme()
  const upright = useUpright()
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed')
  const [reading, setReading] = useState(0) // a new number gives a fresh open book
  const closed = useRef<HTMLDivElement>(null)
  const book = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ tab: 'today' })
  const [turn, setTurn] = useState<{ n: number; dir: 'fwd' | 'back' } | null>(null)

  // Opening: the open book lies ready (and already painted) under the closed one, squeezed to exactly its size. Both
  // grow together into their final place while the cover swings away, so nothing ever cuts.
  useLayoutEffect(() => {
    if (phase !== 'opening' || !closed.current || !book.current) return
    const a = closed.current.getBoundingClientRect(), b = book.current.getBoundingClientRect()
    const fit = (from: DOMRect, to: DOMRect) => `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width}, ${to.height / from.height})`
    const move = { duration: 1150, easing: 'cubic-bezier(.5, 0, .15, 1)', fill: 'both' } as const
    const moves = [
      closed.current.animate({ transform: ['none', fit(a, b)] }, move),
      book.current.animate({ transform: [fit(b, a), 'none'] }, move),
    ]
    const timer = setTimeout(() => setPhase('open'), OPENING)
    return () => { clearTimeout(timer); moves.forEach(m => m.cancel()) }
  }, [phase])
  const close = () => { setTurn(null); setReading(reading + 1); setPhase('closed') }

  /** Go to another part of the book; a page turns in the direction you are moving. */
  const go = (next: View) => {
    if (!reducedMotion() && place(next) !== place(view)) setTurn({ n: (turn?.n ?? 0) + 1, dir: place(next) > place(view) ? 'fwd' : 'back' })
    setView(next)
  }

  /** A swipe across the open book turns to the next or the previous part. */
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: TouchEvent) => {
    const busy = e.touches.length > 1 || (e.target as Element).closest('input, textarea') || e.currentTarget.querySelector('.has-sheet')
    touch.current = busy ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e: TouchEvent) => {
    if (!touch.current) return
    const dx = e.changedTouches[0].clientX - touch.current.x, dy = e.changedTouches[0].clientY - touch.current.y
    touch.current = null
    if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return
    if (dx > 0 && view.bookId) return go({ tab: 'books' })
    const tab = ORDER[ORDER.indexOf(view.tab) + (dx < 0 ? 1 : -1)]
    if (tab) go({ tab })
  }

  const tools = (inBook: boolean) => (
    <div className="tools">
      {inBook && <button className="icon-btn" onClick={close} aria-label={t.closeBook} title={t.closeBook}><BookIcon size={20} /></button>}
      <button className="icon-btn lang" onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} lang={lang === 'hi' ? 'en' : 'hi'}
        aria-label={lang === 'hi' ? 'English' : 'हिंदी'}>{lang === 'hi' ? 'EN' : 'हिं'}</button>
      <button className="icon-btn" onClick={toggle} aria-label={dark ? t.toLight : t.toDark} title={dark ? t.toLight : t.toDark}>
        {dark ? <SunIcon size={20} /> : <MoonIcon size={20} />}
      </button>
    </div>
  )

  const tabs = [
    { id: 'today' as Tab, label: t.tabToday, Icon: SunHorizonIcon },
    { id: 'books' as Tab, label: t.tabBooks, Icon: BooksIcon },
    { id: 'progress' as Tab, label: t.tabProgress, Icon: ChartBarIcon },
    { id: 'settings' as Tab, label: t.tabSettings, Icon: GearSixIcon },
  ]
  const addBook = () => go({ tab: 'books', adding: true })
  const openBook = (id: number) => go({ tab: 'books', bookId: id })

  let screen
  if (view.tab === 'today') screen = <Today goSettings={() => go({ tab: 'settings' })} goBooks={addBook} />
  else if (view.tab === 'books' && view.bookId) screen = <BookDetail id={view.bookId} onBack={() => go({ tab: 'books' })} />
  else if (view.tab === 'books') screen = <Books adding={!!view.adding} setAdding={adding => setView({ tab: 'books', adding })} onOpen={openBook} />
  else if (view.tab === 'progress') screen = <ProgressView goBooks={addBook} />
  else screen = <SettingsView />

  return (
    <>
      <DialogProvider key={reading}>
        <div className={`desk ${phase}`} inert={phase === 'closed'}>
          {upright && <Student className="reader" view={READER} />}
          <div className="stage">
            <div ref={book} className="book">
              <main key={`${view.tab}-${view.bookId ?? ''}`} className={`pages ${turn ? `turn-${turn.dir}` : ''}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>{screen}</main>
              {phase === 'opening' && [0, 1].map(n => <div key={n} className="leaf fwd" aria-hidden><i /><i /></div>)}
              {turn && <div key={turn.n} className={`leaf ${turn.dir}`} aria-hidden><i /><i /></div>}
            </div>
            <nav className="tabs">
              {tabs.map(({ id, label, Icon }) => (
                <button key={id} className={view.tab === id ? 'on' : ''} aria-current={view.tab === id ? 'page' : undefined}
                  onClick={() => go({ tab: id })}>
                  <Icon size={20} weight={view.tab === id ? 'fill' : 'regular'} />{label}
                </button>
              ))}
            </nav>
            {tools(true)}
          </div>
        </div>
      </DialogProvider>
      {phase !== 'open' && <Cover book={closed} opening={phase === 'opening'} onOpen={() => setPhase(reducedMotion() ? 'open' : 'opening')} />}
      {phase !== 'open' && tools(false)}
    </>
  )
}
