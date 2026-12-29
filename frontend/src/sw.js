// Lets the app open without internet. The build fills in the two constants (vite.config.ts).
// The student's data is not in here: it lives in IndexedDB and is never touched.
const CACHE = 'syllabus-__VERSION__'
const FILES = ['__FILES__']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))))
})

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('syllabus-') && key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  // the page itself: the newest one when there is internet, the kept one when there is none or it is slow
  if (e.request.mode === 'navigate') e.respondWith(page(e.request))
  else if (FILES.includes(url.pathname)) e.respondWith(kept(url.pathname).then(r => r ?? fetch(e.request)))
})

const kept = async path => (await caches.open(CACHE)).match(path)

async function page(request) {
  const fresh = fetch(request).then(r => { if (!r.ok) throw new Error(String(r.status)); return r })
  const slow = new Promise((_, no) => setTimeout(no, 4000))
  try { return await Promise.race([fresh, slow]) }
  catch { return (await kept('/')) ?? fresh }
}
