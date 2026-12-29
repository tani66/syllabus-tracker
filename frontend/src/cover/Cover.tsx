import type { Ref } from 'react'
import { useLang } from '../i18n'
import type { View } from './scene'
import Student from './Student'

const VIEW: View = { size: 0.95, x: 0.5, y: 0.46 }

/** Front page: the closed book, with the student on its cover. While `opening`, the cover swings
    away from the open book, which App keeps ready right under it. */
export default function Cover({ book, opening, onOpen }: { book: Ref<HTMLDivElement>; opening: boolean; onOpen: () => void }) {
  const { t } = useLang()
  return (
    <div className={`cover ${opening ? 'leaving' : ''}`} inert={opening}>
      <div ref={book} className="closed-book">
        <div className="cover-board">
          <main className="cover-book">
            <Student className="cover-art" view={VIEW} />
            <div className="cover-title">
              <h1>{t.appName}</h1>
              <p>{t.tagline}</p>
              <button className="btn cover-btn" onClick={onOpen}>{t.openBook}</button>
            </div>
          </main>
          <i className="cover-inside" aria-hidden />
        </div>
      </div>
    </div>
  )
}
