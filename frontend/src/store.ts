// The student's data, kept on this device. No server is involved.
//  - IndexedDB holds the data; every change is one transaction that reads, changes and writes,
//    so two open tabs cannot overwrite each other and a crash cannot leave half a change.
//  - localStorage holds a second copy. Whichever copy is newer wins, so if one is damaged or
//    refused by the browser, the other one carries on.
//  - A backup file (see Settings) is the way to another phone or browser.
import type { Book, Chapter, Exam, Settings, Status, Topic } from './api'
import { getDict } from './i18n'

export interface Data {
  app: 'syllabus-tracker'
  version: 1
  savedAt: number
  nextId: number
  books: Book[]
  settings: Settings
  activity: Record<string, number[]> // yyyy-mm-dd -> topics studied or revised that day
  lastBackup: number | null
  startedAt: number
  importedFrom: string | null // user id whose data was taken over from the old server version
}

const MIRROR = 'syllabus-data'
const TOO_BIG = 'too big'
const empty = (): Data => ({
  app: 'syllabus-tracker', version: 1, savedAt: 0, nextId: 1, books: [], settings: { exams: [], examDate: null, revisionBufferDays: 0 },
  activity: {}, lastBackup: null, startedAt: Date.now(), importedFrom: null,
})

// ---------- checking data that comes from outside (a backup file, the second copy) ----------

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObject) : [])
export const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null)
const stamp = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)
export const isLink = (s: string) => { try { return /^https?:$/.test(new URL(s).protocol) } catch { return false } }

/** Earlier versions knew a single exam date without a name: it becomes the first exam. */
const firstExam = (date: string | null | undefined): Exam[] => (date ? [{ id: 0, name: '', date }] : [])
function upgrade(d: Data | undefined): Data | null {
  if (d) d.settings.exams ??= firstExam(d.settings.examDate)
  return d ?? null
}

/** Reads anything into valid data, or throws when it is not a Syllabus Tracker file. */
export function readData(raw: unknown): Data {
  if (!isObject(raw) || raw.app !== 'syllabus-tracker' || !Array.isArray(raw.books)) throw new Error(getDict().badBackup)
  if (raw.version !== 1) throw new Error(getDict().newerBackup)
  const used = new Set<number>()
  let top = 0
  const all = [raw.books, list(raw.books).map(b => b.chapters), list(raw.books).flatMap(b => list(b.chapters).map(c => c.topics))]
  for (const x of all.flat(2)) if (isObject(x) && Number.isSafeInteger(x.id)) top = Math.max(top, x.id as number)
  const id = (v: unknown) => {
    const n = Number.isSafeInteger(v) && (v as number) > 0 && !used.has(v as number) ? (v as number) : ++top
    used.add(n)
    return n
  }
  const topicIds = new Set<number>()
  const topic = (t: Record<string, unknown>): Topic => {
    const status = ([0, 1, 2, 3].includes(t.status as number) ? t.status : 0) as Status
    const link = clean(t.link, 1000)
    const tid = Number.isSafeInteger(t.id) && (t.id as number) > 0 && !topicIds.has(t.id as number) ? (t.id as number) : ++top
    topicIds.add(tid)
    return {
      id: tid, title: clean(t.title, 300) || '?', status, readOn: status ? day(t.readOn) : null, lastRevisedOn: status ? day(t.lastRevisedOn) : null,
      notes: clean(t.notes, 4000) || null, link: isLink(link) ? link : null,
    }
  }
  const chapter = (c: Record<string, unknown>): Chapter => ({ id: id(c.id), title: clean(c.title, 300), topics: list(c.topics).map(topic) })
  const books = list(raw.books).map((b): Book => ({ id: id(b.id), title: clean(b.title, 200) || '?', subject: clean(b.subject, 100), chapters: list(b.chapters).map(chapter) }))
  const settings = isObject(raw.settings) ? raw.settings : {}
  const examIds = new Set<number>()
  const exams = Array.isArray(settings.exams) ? list(settings.exams).flatMap((e): Exam[] => {
    const date = day(e.date)
    if (!date) return []
    const eid = Number.isSafeInteger(e.id) && (e.id as number) >= 0 && !examIds.has(e.id as number) ? (e.id as number) : ++top
    examIds.add(eid)
    top = Math.max(top, eid)
    return [{ id: eid, name: clean(e.name, 100), date }]
  }) : firstExam(day(settings.examDate))
  const activity: Data['activity'] = {}
  if (isObject(raw.activity)) for (const [k, v] of Object.entries(raw.activity)) {
    if (day(k) && Array.isArray(v)) activity[k] = [...new Set(v.filter(Number.isSafeInteger))]
  }
  return {
    app: 'syllabus-tracker', version: 1, savedAt: stamp(raw.savedAt) ?? 1, books, activity,
    nextId: Math.max(top + 1, stamp(raw.nextId) ?? 1),
    settings: { exams, examDate: day(settings.examDate), revisionBufferDays: Math.min(365, Math.max(0, Math.round(Number(settings.revisionBufferDays)) || 0)) },
    lastBackup: stamp(raw.lastBackup), startedAt: stamp(raw.startedAt) ?? Date.now(),
    importedFrom: typeof raw.importedFrom === 'string' ? raw.importedFrom : null,
  }
}

// ---------- the two copies ----------

let opening: Promise<IDBDatabase> | null = null
function openDb() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('syllabus-tracker', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('data')
    r.onsuccess = () => { r.result.onclose = () => { opening = null }; r.result.onversionchange = () => { r.result.close(); opening = null }; resolve(r.result) }
    r.onerror = () => reject(r.error)
  }).catch(e => { opening = null; throw e })
  return opening
}

function readMirror(): Data | null {
  try { return readData(JSON.parse(localStorage.getItem(MIRROR) ?? '')) } catch { return null }
}
const newer = (a: Data | null, b: Data | null) => (!a ? b : !b ? a : b.savedAt > a.savedAt ? b : a)
const next = (d: Data) => { d.savedAt = Math.max(Date.now(), d.savedAt + 1); return d }

async function transaction(mode: IDBTransactionMode): Promise<IDBTransaction> {
  const start = async () => (await openDb()).transaction('data', mode, { durability: 'strict' })
  // phones may drop the connection while the app is in the background: open it once more
  try { return await start() } catch { opening = null; return start() }
}

/** Runs `change` on the data and saves the result; without `write` it only reads. */
async function access<T>(change: (d: Data) => T, write: boolean): Promise<T> {
  let tx: IDBTransaction
  try { tx = await transaction(write ? 'readwrite' : 'readonly') } catch {
    // the browser refuses IndexedDB: the second copy is then the only one
    if (localStorage.getItem(MIRROR) === TOO_BIG) throw new Error(getDict().notOpened) // never carry on from an outdated copy
    const d = readMirror() ?? empty()
    const result = change(d)
    if (write) localStorage.setItem(MIRROR, JSON.stringify(next(d)))
    return result
  }
  return new Promise<T>((resolve, reject) => {
    let result: T, saved: Data | null = null, failed: unknown = null
    const box = tx.objectStore('data'), get = box.get('main')
    get.onsuccess = () => {
      try {
        const d = newer(upgrade(get.result as Data | undefined), readMirror()) ?? empty()
        result = change(d)
        if (write) { saved = next(d); box.put(saved, 'main') }
      } catch (e) { failed = e; tx.abort() }
    }
    tx.oncomplete = () => {
      if (saved) try { localStorage.setItem(MIRROR, JSON.stringify(saved)) } catch {
        // no room for the second copy; the first one is safe, and the outdated second one must go
        try { localStorage.removeItem(MIRROR); localStorage.setItem(MIRROR, TOO_BIG) } catch { /* storage refused */ }
      }
      resolve(result)
    }
    tx.onabort = () => reject(failed ?? tx.error ?? new Error(getDict().notSaved))
  })
}

// ---------- taking over what the earlier version kept on the .NET server ----------

async function importFromServer() {
  const uid = localStorage.getItem('uid') // only devices that used the earlier version have one
  if (!uid || await access(d => d.importedFrom === uid, false)) return
  const get = async (path: string) => {
    const r = await fetch('/api' + path, { headers: { 'X-User-Id': uid }, signal: AbortSignal.timeout(4000) })
    if (!r.ok) throw new Error(r.statusText)
    return r.json()
  }
  const books: Book[] = await Promise.all((await get('/books') as { id: number }[]).map(b => get(`/books/${b.id}`)))
  const settings: Settings = await get('/settings')
  let activity: Data['activity'] = {}
  try { activity = JSON.parse(localStorage.getItem('activity') ?? '{}') } catch { /* no log */ }
  const old = readData({ app: 'syllabus-tracker', version: 1, books, settings, activity })
  await access(d => {
    if (d.importedFrom === uid) return // another tab was faster
    const shift = d.nextId - 1
    for (const b of old.books) {
      b.id += shift
      for (const c of b.chapters) { c.id += shift; for (const t of c.topics) t.id += shift }
    }
    d.books.push(...old.books)
    d.nextId = old.nextId + shift
    for (const [k, ids] of Object.entries(old.activity)) d.activity[k] = [...(d.activity[k] ?? []), ...ids.map(i => i + shift)]
    if (!d.settings.exams.length) d.settings = old.settings
    d.importedFrom = uid
  }, true)
}

// if the old server is not running, the next start tries again
const ready = importFromServer().catch(() => {})

export const read = async <T>(fn: (d: Data) => T) => { await ready; return access(fn, false) }
export const change = async <T>(fn: (d: Data) => T) => { await ready; return access(fn, true) }

/** Asks the browser not to clear this data when space runs low. */
export function keepSafe() {
  navigator.storage?.persist?.().catch(() => {})
}
read(d => d.books.length > 0).then(hasBooks => { if (hasBooks) keepSafe() }).catch(() => {})
