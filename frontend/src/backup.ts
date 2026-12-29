import { today } from './day'
import { change, keepSafe, read, readData, type Data } from './store'

const DAY = 864e5

/** Saves everything into one file: the share sheet on phones that allow it, else a download.
    Returns false when the student closes the share sheet. */
export async function downloadBackup(): Promise<boolean> {
  const text = JSON.stringify(await read(d => ({ ...d, lastBackup: Date.now() })))
  const file = new File([text], `syllabus-backup-${today()}.json`, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }) }
    catch (e) { if ((e as Error).name === 'AbortError') return false; save(file) }
  } else save(file)
  await change(d => { d.lastBackup = Date.now() })
  return true
}

function save(file: File) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

export async function readBackup(file: File): Promise<Data> {
  let raw: unknown
  try { raw = JSON.parse(await file.text()) } catch { raw = null }
  return readData(raw)
}

/** Puts `data` in place of the current data and returns what was there before. */
export async function replaceData(data: Data): Promise<Data> {
  const before = await change(d => {
    const old = structuredClone(d)
    const { savedAt, importedFrom } = d // these belong to this device, not to the file
    Object.assign(d, structuredClone(data), { savedAt, importedFrom })
    return old
  })
  keepSafe()
  return before
}

/** True when a student with books has had no backup for two weeks. */
export const backupDue = () => read(d => d.books.length > 0 && Date.now() - (d.lastBackup ?? d.startedAt) > 14 * DAY)
