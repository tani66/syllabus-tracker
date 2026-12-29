// On-device OCR with Tesseract.js (free, Apache-2.0). The photo never leaves the phone.
// Loaded lazily so the main app stays small on cheap phones.

export type OcrLang = 'eng' | 'hin' | 'eng+hin'

/** Shrink big camera photos: faster OCR and less memory on low-end phones. */
async function downscale(file: File, maxSide = 1800): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  if (scale === 1) { bmp.close(); return file }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.filter = 'grayscale(1) contrast(1.2)'
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise(res => canvas.toBlob(b => res(b ?? file), 'image/jpeg', 0.9))
}

export async function readIndexPhoto(file: File, lang: OcrLang, onProgress: (pct: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  const image = await downscale(file)
  const worker = await createWorker(lang.split('+'), 1, {
    logger: m => { if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100)) },
  })
  try {
    const { data } = await worker.recognize(image)
    return data.text
  } finally {
    await worker.terminate()
  }
}
