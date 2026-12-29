import { today } from './day'
import { read } from './store'

/** Topics studied or revised per day: the daily log merged with the dates on the topics. */
export const loadActivity = () => read(d => {
  const days = new Map<string, Set<number>>()
  const add = (day: string | null, id: number) => {
    if (!day) return
    if (!days.has(day)) days.set(day, new Set())
    days.get(day)!.add(id)
  }
  for (const [day, ids] of Object.entries(d.activity)) ids.forEach(id => add(day, id))
  for (const tp of d.books.flatMap(b => b.chapters).flatMap(c => c.topics)) {
    add(tp.readOn, tp.id)
    add(tp.lastRevisedOn, tp.id)
  }
  return new Map([...days].map(([day, ids]) => [day, ids.size]))
})

/** Days in a row with study. Today counts once something is done; until then the streak is still alive. */
export function streak(activity: Map<string, number>): number {
  let n = 0
  for (let back = activity.get(today()) ? 0 : 1; activity.get(today(-back)); back++) n++
  return n
}
