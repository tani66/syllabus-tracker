// Turns the raw text of a book's index into chapters and topics (English and Hindi).
// Only a good guess: the student corrects the result before saving.
import type { ParsedChapter } from './api'

const D = '[0-9०-९]'
const DOT_LEADERS = /[.·…_\-–—]{2,}/g
const TRAILING_PAGE = new RegExp(`\\s+(${D}{1,4})(\\s*[-–]\\s*${D}{1,4})?\\s*$`)
const LEADER_THEN_PAGE = new RegExp(`[.·…_\\-–—]{2,}\\s*${D}{1,4}(\\s*[-–]\\s*${D}{1,4})?\\s*$`)
const CHAPTER_WORD = /^(chapter|unit|part|section|lesson|module|अध्याय|इकाई|भाग|खंड|खण्ड|पाठ)(?=[\s:.\-–)0-9०-९]|$)\.?\s*([0-9०-९]+|[IVXLC]+)?\s*[:.\-–)]?\s*/i
const SUB_NUMBER = new RegExp(`^${D}{1,3}\\s*[.)]\\s*${D}{1,3}([.)]\\s*${D}{1,3})*[.)]?\\s+`)
const TOP_NUMBER = new RegExp(`^${D}{1,3}\\s*[.):]?\\s+`)
const ROMAN = /^[IVXLC]{1,6}\s*[.):]\s+/
const BULLET = /^([-•*·▪◦●►✓]|\(?[a-zA-Z]\))\s*/
const EDGE_PUNCTUATION = /^[^\p{L}\p{N}(["'“‘]+|[\s:.\-–—|,]+$/gu

const SKIP = new Set([
  'contents', 'content', 'table of contents', 'index', 'page', 'page no', 'page no.', 'pages', 'chapter', 'chapters', 'topics',
  'विषय सूची', 'विषय-सूची', 'अनुक्रमणिका', 'अनुक्रम', 'पृष्ठ', 'पृष्ठ सं', 'पृष्ठ संख्या', 'क्र.', 'क्रमांक', 'अध्याय',
])

/** Reads both 0-9 and Devanagari digits. */
const toNumber = (digits: string) => Number([...digits].map(c => (c >= '०' ? c.charCodeAt(0) - 0x966 : c)).join(''))

/** "Revolt of 1857" ends in a year, not a page. In a very thick book 1000+ can be a page,
    but then the page number before it is close by. */
const isYear = (n: number, lastPage: number) =>
  n >= 1000 && n <= 2099 && !(lastPage > 0 && n >= lastPage && n - lastPage <= 150)

function looksLikeTitle(s: string) {
  if (s.length < 3 || SKIP.has(s.toLowerCase())) return false
  // Hindi vowel signs are marks, not letters; OCR noise like "|| ~ 3 =" has very few of either
  const letters = s.match(/[\p{L}\p{Mn}\p{Mc}]/gu)?.length ?? 0
  return letters >= 3 && letters >= s.length * 0.4
}

export function parseIndex(text: string): ParsedChapter[] {
  const chapters: ParsedChapter[] = []
  let last = '', lastPage = 0

  for (const raw of text.slice(0, 50_000).split(/\r?\n/)) {
    let line = raw.replace(/\s+/g, ' ').trim()
    if (!line) continue

    const hasLeader = LEADER_THEN_PAGE.test(line)
    line = line.replace(DOT_LEADERS, ' ')
    const page = TRAILING_PAGE.exec(line)
    if (page) {
      const n = toNumber(page[1])
      if (hasLeader || !isYear(n, lastPage)) { line = line.slice(0, page.index); lastPage = n }
    }
    line = line.trim()

    let isChapter = false
    const word = CHAPTER_WORD.exec(line)
    const strip = (re: RegExp) => { const m = re.exec(line); if (m) line = line.slice(m[0].length); return !!m }
    if (word && word[0].length < line.length) { isChapter = true; line = line.slice(word[0].length) }
    else if (strip(SUB_NUMBER)) { /* 1.2 Topic */ }
    else if (strip(TOP_NUMBER) || strip(ROMAN)) isChapter = true
    else strip(BULLET)

    const title = line.replace(EDGE_PUNCTUATION, '').trim().slice(0, 300)
    if (!looksLikeTitle(title) || title.toLowerCase() === last) continue
    last = title.toLowerCase()

    if (isChapter) chapters.push({ title, topics: [] })
    else {
      if (!chapters.length) chapters.push({ title: 'Topics', topics: [] })
      chapters.at(-1)!.topics.push(title)
    }
  }

  // a chapter without topics is itself something to study
  for (const c of chapters) if (!c.topics.length) c.topics.push(c.title)
  return chapters
}
