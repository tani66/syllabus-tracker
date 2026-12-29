import { createContext, useContext, useState, type ReactNode } from 'react'

export type Lang = 'hi' | 'en'

const en = {
  appName: 'Syllabus Tracker', tagline: 'Your whole syllabus in one book.',
  // the book
  openBook: 'Open book', closeBook: 'Close book',
  toLight: 'Switch to light theme', toDark: 'Switch to dark theme',
  tabToday: 'Today', tabBooks: 'Books', tabProgress: 'Progress', tabSettings: 'Settings',
  loading: 'Loading…', error: 'Something went wrong', retry: 'Try again', save: 'Save', cancel: 'Cancel',
  delete: 'Delete', edit: 'Edit', done: 'Done', back: 'Back', next: 'Next', saved: 'Saved',
  // status
  s0: 'To study', s1: 'Studied', s2: 'Revision 1', s3: 'Revision 2',
  topicsN: (n: number) => (n === 1 ? '1 topic' : `${n} topics`),
  // today
  daysToExam: (n: number, exam: string): string => `${n === 1 ? 'day' : 'days'} to ${exam || 'the exam'}`,
  setExamCta: 'Add exam', setExamFirst: 'With an exam date, you get a small target for every day.',
  examPassed: 'Your exams are over. Add the next one to get a daily target.',
  allDoneToday: "Today's target is complete. Well done!", allStudied: 'Every topic is studied. Only revision is left.',
  heavy: 'This is a heavy day. A later exam date or fewer topics would ease it.',
  revisionsDue: 'Revise today', noRevisions: 'Nothing to revise today.', revDone: 'Revised', overdue: 'late',
  // books
  emptyBooksTitle: 'No books yet', emptyBooksText: 'Add a book to turn its index into a checklist.',
  trySample: 'Try a sample book', sampleTitle: 'Sample: Indian Polity', sampleSubject: 'Polity',
  sampleChapters: [
    { title: 'Constitutional Framework', topics: ['Historical Background', 'Making of the Constitution', 'Salient Features', 'Preamble'] },
    { title: 'Fundamental Rights', topics: ['Right to Equality', 'Right to Freedom', 'Writs'] },
    { title: 'Parliament', topics: ['Lok Sabha', 'Rajya Sabha', 'Parliamentary Committees'] },
  ] as { title: string; topics: string[] }[],
  addBook: 'Add book', bookTitle: 'Book name', subject: 'Subject', subjectHint: 'e.g. Polity, History',
  addPhoto: 'Photo of the index page', addAnotherPhoto: 'Add the next index page',
  takePhoto: 'Take photo', uploadPhoto: 'Upload photo',
  photoPrivacy: 'Your photo stays on this device.',
  reading: 'Reading photo…', firstTimeNote: 'The first time needs internet for language data.',
  orPaste: 'Or type / paste the index', makeChecklist: 'Make checklist',
  reviewChecklist: 'Check the names', nothingFound: 'No topics found. Try a clearer photo or type them.',
  chapter: 'Chapter', topic: 'Topic', addChapter: 'Add chapter', addTopic: 'Add topic', saveBook: 'Save book',
  markHint: 'Choose one, then tap the topics.',
  optional: 'optional', notes: 'My notes', link: 'My link', openLink: 'Open link',
  // progress
  studied: 'studied', emptyProgress: 'Your progress appears here once you add a book.',
  streakDays: (n: number): string => (n === 1 ? 'day in a row' : 'days in a row'),
  streakZero: 'Study one topic today to start a streak.',
  prevMonth: 'Previous month', nextMonth: 'Next month',
  // settings
  exams: 'My exams', exam: 'Exam', examName: 'Exam name', examNameHint: 'e.g. SSC CGL, UPSC Prelims', examDate: 'Exam date',
  examNext: 'Your daily target works towards the next exam.', examOver: 'Over', dateAhead: 'Choose a date after today.',
  inDays: (n: number): string => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`),
  bufferDays: 'Last days only for revision', fewer: 'One day less', more: 'One day more',
  // the data on this device and its backup
  notFound: 'This entry no longer exists.',
  badLink: 'The link must start with http:// or https://',
  notSaved: 'This could not be saved. The device may be out of space.',
  notOpened: 'Your data could not be opened. Close the app and open it again.',
  badBackup: 'This is not a Syllabus Tracker backup file.',
  newerBackup: 'This backup comes from a newer version of the app. Reload the app and try again.',
}

type Dict = typeof en

const hi: Dict = {
  appName: 'सिलेबस ट्रैकर', tagline: 'पूरा सिलेबस, एक ही किताब में।',
  openBook: 'किताब खोलें', closeBook: 'किताब बंद करें',
  toLight: 'लाइट थीम करें', toDark: 'डार्क थीम करें',
  tabToday: 'आज', tabBooks: 'किताबें', tabProgress: 'प्रगति', tabSettings: 'सेटिंग',
  loading: 'लोड हो रहा है…', error: 'कुछ गलत हो गया', retry: 'फिर से कोशिश करें', save: 'सेव करें', cancel: 'रद्द करें',
  delete: 'हटाएँ', edit: 'बदलें', done: 'हो गया', back: 'वापस', next: 'आगे', saved: 'सेव हो गया',
  s0: 'पढ़ना बाकी', s1: 'पढ़ लिया', s2: 'रिवीज़न 1', s3: 'रिवीज़न 2',
  topicsN: (n: number) => `${n} टॉपिक`,
  daysToExam: (_n: number, exam: string) => `दिन ${exam || 'परीक्षा'} में`,
  setExamCta: 'परीक्षा जोड़ें', setExamFirst: 'तारीख डालने पर हर दिन का छोटा लक्ष्य मिलेगा।',
  examPassed: 'आपकी परीक्षाएँ हो चुकी हैं। रोज़ के लक्ष्य के लिए अगली परीक्षा जोड़ें।',
  allDoneToday: 'आज का लक्ष्य पूरा हो गया। शाबाश!', allStudied: 'सारे टॉपिक पढ़ लिए। अब सिर्फ रिवीज़न बाकी है।',
  heavy: 'आज का लक्ष्य भारी है। परीक्षा की तारीख आगे करें या टॉपिक कम करें।',
  revisionsDue: 'आज का रिवीज़न', noRevisions: 'आज कोई रिवीज़न नहीं है।', revDone: 'दोहरा लिया', overdue: 'देर हो गई',
  emptyBooksTitle: 'अभी कोई किताब नहीं', emptyBooksText: 'किताब जोड़ें, उसकी विषय-सूची चेकलिस्ट बन जाएगी।',
  trySample: 'सैंपल किताब देखें', sampleTitle: 'सैंपल: भारतीय राजव्यवस्था', sampleSubject: 'राजव्यवस्था',
  sampleChapters: [
    { title: 'संवैधानिक ढाँचा', topics: ['ऐतिहासिक पृष्ठभूमि', 'संविधान का निर्माण', 'संविधान की विशेषताएँ', 'प्रस्तावना'] },
    { title: 'मौलिक अधिकार', topics: ['समानता का अधिकार', 'स्वतंत्रता का अधिकार', 'रिट'] },
    { title: 'संसद', topics: ['लोकसभा', 'राज्यसभा', 'संसदीय समितियाँ'] },
  ],
  addBook: 'किताब जोड़ें', bookTitle: 'किताब का नाम', subject: 'विषय', subjectHint: 'जैसे राजव्यवस्था, इतिहास',
  addPhoto: 'विषय-सूची के पेज की फोटो', addAnotherPhoto: 'अगला पेज जोड़ें',
  takePhoto: 'फोटो खींचें', uploadPhoto: 'फोटो अपलोड करें',
  photoPrivacy: 'आपकी फोटो इसी डिवाइस में रहती है।',
  reading: 'फोटो पढ़ी जा रही है…', firstTimeNote: 'पहली बार भाषा के डेटा के लिए इंटरनेट चाहिए।',
  orPaste: 'या विषय-सूची टाइप / पेस्ट करें', makeChecklist: 'चेकलिस्ट बनाएँ',
  reviewChecklist: 'नाम जाँच लें', nothingFound: 'कोई टॉपिक नहीं मिला। साफ फोटो लें या खुद टाइप करें।',
  chapter: 'अध्याय', topic: 'टॉपिक', addChapter: 'अध्याय जोड़ें', addTopic: 'टॉपिक जोड़ें', saveBook: 'किताब सेव करें',
  markHint: 'एक चुनें, फिर टॉपिक पर टैप करें।',
  optional: 'ज़रूरी नहीं', notes: 'मेरे नोट्स', link: 'मेरा लिंक', openLink: 'लिंक खोलें',
  studied: 'पढ़ लिया', emptyProgress: 'किताब जोड़ने के बाद आपकी प्रगति यहाँ दिखेगी।',
  streakDays: () => 'दिन लगातार पढ़ाई',
  streakZero: 'लगातार पढ़ाई की शुरुआत के लिए आज एक टॉपिक पढ़ें।',
  prevMonth: 'पिछला महीना', nextMonth: 'अगला महीना',
  exams: 'मेरी परीक्षाएँ', exam: 'परीक्षा', examName: 'परीक्षा का नाम', examNameHint: 'जैसे SSC CGL, UPSC Prelims', examDate: 'परीक्षा की तारीख',
  examNext: 'रोज़ का लक्ष्य सबसे पहली परीक्षा के हिसाब से बनता है।', examOver: 'हो चुकी', dateAhead: 'आज के बाद की तारीख चुनें।',
  inDays: (n: number) => (n === 0 ? 'आज' : n === 1 ? 'कल' : `${n} दिन`),
  bufferDays: 'आखिरी दिन सिर्फ रिवीज़न के', fewer: 'एक दिन कम', more: 'एक दिन ज़्यादा',
  // the data on this device and its backup
  notFound: 'यह अब मौजूद नहीं है।',
  badLink: 'लिंक http:// या https:// से शुरू होना चाहिए',
  notSaved: 'सेव नहीं हो पाया। शायद डिवाइस में जगह नहीं है।',
  notOpened: 'आपका डेटा खुल नहीं पाया। ऐप बंद करके फिर से खोलें।',
  badBackup: 'यह सिलेबस ट्रैकर की बैकअप फाइल नहीं है।',
  newerBackup: 'यह बैकअप ऐप के नए वर्ज़न का है। ऐप को रीलोड करके फिर कोशिश करें।',
}

const dicts: Record<Lang, Dict> = { en, hi }

interface Ctx { lang: Lang; t: Dict; setLang: (l: Lang) => void }
const LangContext = createContext<Ctx>({ lang: 'en', t: en, setLang: () => {} })

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'en')
  const setLang = (l: Lang) => {
    localStorage.setItem('lang', l)
    document.documentElement.lang = l
    setLangState(l)
  }
  return <LangContext.Provider value={{ lang, t: dicts[lang], setLang }}>{children}</LangContext.Provider>
}

export const useLang = () => useContext(LangContext)
export const getDict = (): Dict => dicts[(localStorage.getItem('lang') as Lang) || 'en']
