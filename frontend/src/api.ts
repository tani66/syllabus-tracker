// Everything the screens can ask for. The data lives on this device, see store.ts.
import { today } from './day'
import { getDict } from './i18n'
import { parseIndex } from './indexParser'
import { buildPlan, dueRevisions, subjectProgress } from './planner'
import { change, clean, isLink, keepSafe, read, type Data } from './store'

export { today }

export type Status = 0 | 1 | 2 | 3 // NotStarted, Read, Revision1, Revision2

export interface BookSummary { id: number; title: string; subject: string; total: number; done: number }
export interface Topic {
  id: number; title: string; status: Status
  readOn: string | null; lastRevisedOn: string | null; notes: string | null; link: string | null
}
export interface Chapter { id: number; title: string; topics: Topic[] }
export interface Book { id: number; title: string; subject: string; chapters: Chapter[] }
export interface ParsedChapter { title: string; topics: string[] }
export interface Settings { examDate: string | null; revisionBufferDays: number }
export interface PlanTopic { id: number; title: string; chapter: string; book: string; subject: string; status: Status }
export interface Plan {
  needsExamDate: boolean; examPassed: boolean; examDate: string | null
  daysLeft: number; studyDaysLeft: number; remainingTopics: number
  dailyTarget: number; doneToday: number; today: PlanTopic[]
  upcoming: { date: string; count: number }[]
}
export interface RevisionDue { topicId: number; title: string; book: string; stage: 1 | 2 | 3; dueOn: string; overdue: boolean }
export interface SubjectProgress {
  subject: string; total: number; notStarted: number; read: number
  revision1: number; revision2: number; percent: number
}
export interface Progress { total: number; done: number; percent: number; subjects: SubjectProgress[] }

const found = <T>(item: T | undefined): T => { if (!item) throw new Error(getDict().notFound); return item }
const named = (title: string, max = 300) => found(clean(title, max) || undefined)
const bookOf = (d: Data, id: number) => found(d.books.find(b => b.id === id))
const chapterOf = (d: Data, id: number) => found(d.books.flatMap(b => b.chapters).find(c => c.id === id))
const topicOf = (d: Data, id: number) => found(d.books.flatMap(b => b.chapters).flatMap(c => c.topics).find(t => t.id === id))
const newTopic = (d: Data, title: string): Topic => ({ id: d.nextId++, title, status: 0, readOn: null, lastRevisedOn: null, notes: null, link: null })

/** Notes on which day a topic was studied, for the streak and the study calendar. */
function log(d: Data, topicId: number, active: boolean) {
  const ids = new Set(d.activity[today()])
  if (active) ids.add(topicId); else ids.delete(topicId)
  d.activity[today()] = [...ids]
}

export const api = {
  parseIndex: async (text: string) => parseIndex(text),
  books: () => read(d => d.books.map((b): BookSummary => {
    const topics = b.chapters.flatMap(c => c.topics)
    return { id: b.id, title: b.title, subject: b.subject, total: topics.length, done: topics.filter(t => t.status !== 0).length }
  })),
  book: (id: number) => read(d => structuredClone(bookOf(d, id))),
  createBook: async (title: string, subject: string, chapters: ParsedChapter[]) => {
    const made = await change(d => {
      const book: Book = {
        id: d.nextId++, title: named(title, 200), subject: clean(subject, 100),
        chapters: chapters
          .map(c => ({ id: d.nextId++, title: clean(c.title, 300), topics: c.topics.map(t => clean(t, 300)).filter(Boolean).map(t => newTopic(d, t)) }))
          .filter(c => c.title || c.topics.length),
      }
      d.books.push(book)
      return { id: book.id }
    })
    keepSafe()
    return made
  },
  updateBook: (id: number, title: string, subject: string) => change(d => { Object.assign(bookOf(d, id), { title: named(title, 200), subject: clean(subject, 100) }) }),
  deleteBook: (id: number) => change(d => { bookOf(d, id); d.books = d.books.filter(b => b.id !== id) }),
  addChapter: (bookId: number, title: string) => change(d => { bookOf(d, bookId).chapters.push({ id: d.nextId++, title: named(title), topics: [] }) }),
  renameChapter: (id: number, title: string) => change(d => { chapterOf(d, id).title = named(title) }),
  deleteChapter: (id: number) => change(d => { chapterOf(d, id); for (const b of d.books) b.chapters = b.chapters.filter(c => c.id !== id) }),
  addTopic: (chapterId: number, title: string) => change(d => { chapterOf(d, chapterId).topics.push(newTopic(d, named(title))) }),
  updateTopic: (id: number, data: { title: string; notes: string; link: string }) => change(d => {
    const link = clean(data.link, 1000)
    if (link && !isLink(link)) throw new Error(getDict().badLink)
    Object.assign(topicOf(d, id), { title: named(data.title), notes: clean(data.notes, 4000) || null, link: link || null })
  }),
  deleteTopic: (id: number) => change(d => { topicOf(d, id); for (const c of d.books.flatMap(b => b.chapters)) c.topics = c.topics.filter(t => t.id !== id) }),
  setStatus: (id: number, status: Status) => change(d => {
    const t = topicOf(d, id)
    if (status === 0) { t.readOn = null; t.lastRevisedOn = null }
    else {
      t.readOn ??= today()
      if (status > 1 && status > t.status) t.lastRevisedOn = today()
    }
    t.status = status
    log(d, id, status !== 0)
  }),
  /** Studied -> revision 1 -> revision 2 */
  revise: (id: number) => change(d => {
    const t = topicOf(d, id)
    if (t.status === 1 || t.status === 2) t.status++
    t.lastRevisedOn = today()
    log(d, id, true)
  }),
  progress: () => read(d => subjectProgress(d.books)),
  settings: () => read(d => ({ ...d.settings })),
  saveSettings: (s: Settings) => change(d => { d.settings = { examDate: s.examDate, revisionBufferDays: Math.min(365, Math.max(0, s.revisionBufferDays)) } }),
  plan: () => read(d => buildPlan(d.books, d.settings, today())),
  revisions: (days = 0) => read(d => dueRevisions(d.books, today(), days)),
}
