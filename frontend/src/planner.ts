// The daily plan, revision list and progress. Nothing here is stored: it is worked out from the
// current state every time, so a missed day is spread over the remaining days by itself.
import type { Book, Exam, Plan, Progress, RevisionDue, Settings, Topic } from './api'
import { addDays, dayNumber } from './day.ts'

const REVISION_DAYS = [1, 7, 30]

interface Placed { topic: Topic; chapter: string; book: Book }
const place = (books: Book[]): Placed[] =>
  books.flatMap(book => book.chapters.flatMap(c => c.topics.map(topic => ({ topic, chapter: c.title, book }))))

/** Groups in the order in which each key first appears. */
function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>()
  for (const item of items) {
    const group = groups.get(key(item))
    if (group) group.push(item); else groups.set(key(item), [item])
  }
  return groups
}

/** Takes one topic from each book in turn, so a day mixes subjects. */
function interleave(topics: Placed[]): Placed[] {
  const queues = [...groupBy(topics, t => t.book.id).values()]
  const longest = Math.max(0, ...queues.map(q => q.length))
  return Array.from({ length: longest }, (_, i) => queues.flatMap(q => q[i] ?? [])).flat()
}

/** The first exam after today; the exam day itself is not a study day. */
export const nextExam = (exams: Exam[], today: string): Exam | null =>
  exams.filter(e => e.date > today).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null

export function buildPlan(books: Book[], settings: Settings, today: string): Plan {
  const exam = nextExam(settings.exams, today)
  const laterExams = settings.exams.filter(e => e.date >= today && e.id !== exam?.id)
    .sort((a, b) => a.date.localeCompare(b.date)).map(e => ({ ...e, daysLeft: dayNumber(e.date) - dayNumber(today) }))
  const none = { daysLeft: 0, studyDaysLeft: 0, remainingTopics: 0, dailyTarget: 0, doneToday: 0, today: [], upcoming: [] }
  if (!exam) return { needsExamDate: !settings.exams.length, examPassed: settings.exams.length > 0, exam, laterExams, ...none }

  const daysLeft = dayNumber(exam.date) - dayNumber(today)

  const studyDays = Math.max(1, daysLeft - Math.max(0, settings.revisionBufferDays))
  const all = place(books)
  const remaining = interleave(all.filter(t => t.topic.status === 0))
  const doneToday = all.filter(t => t.topic.readOn === today)

  // topics finished today count too, so the target does not shrink while studying
  const target = Math.ceil((remaining.length + doneToday.length) / studyDays)
  const pending = remaining.slice(0, Math.max(0, target - doneToday.length))

  const upcoming = []
  let left = remaining.length - pending.length
  for (let i = 1; i < studyDays && i <= 7 && left > 0; i++) {
    const count = Math.ceil(left / (studyDays - i))
    upcoming.push({ date: addDays(today, i), count })
    left -= count
  }

  return {
    needsExamDate: false, examPassed: false, exam, laterExams, daysLeft, studyDaysLeft: studyDays,
    remainingTopics: remaining.length, dailyTarget: target, doneToday: doneToday.length,
    today: [...doneToday, ...pending].map(({ topic, chapter, book }) =>
      ({ id: topic.id, title: topic.title, chapter, book: book.title, subject: book.subject, status: topic.status })),
    upcoming,
  }
}

/** The next open revision of every studied topic: 1, 7 and 30 days after it was first read. */
export function dueRevisions(books: Book[], today: string, lookAheadDays: number): RevisionDue[] {
  const list: RevisionDue[] = []
  for (const { topic, book } of place(books)) {
    if (!topic.readOn || topic.status === 0) continue
    if (topic.status === 3 && topic.lastRevisedOn && topic.lastRevisedOn >= addDays(topic.readOn, REVISION_DAYS[2])) continue // all done
    const stage = topic.status
    const dueOn = addDays(topic.readOn, REVISION_DAYS[stage - 1])
    if (dayNumber(dueOn) - dayNumber(today) > lookAheadDays) continue
    list.push({ topicId: topic.id, title: topic.title, book: book.title, stage, dueOn, overdue: dueOn < today })
  }
  return list.sort((a, b) => a.dueOn.localeCompare(b.dueOn))
}

export function subjectProgress(books: Book[]): Progress {
  const percent = (done: number, total: number) => (total ? Math.round((100 * done) / total) : 0)
  const all = place(books)
  const subjects = [...groupBy(all, t => t.book.subject.trim() || 'General')]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([subject, topics]) => {
      const [notStarted, read, revision1, revision2] = [0, 1, 2, 3].map(s => topics.filter(t => t.topic.status === s).length)
      return { subject, total: topics.length, notStarted, read, revision1, revision2, percent: percent(topics.length - notStarted, topics.length) }
    })
  const done = all.filter(t => t.topic.status !== 0).length
  return { total: all.length, done, percent: percent(done, all.length), subjects }
}
