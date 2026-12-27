// 인터넷이 없어도 마지막으로 연 화면이 열리게 한다. 이 사이트의 파일만 다루고 다른 곳에는 아무것도 보내지 않는다.
const CACHE = 'naesin-calculator-1'
const HOME = new URL('./', self.location).href
const ASSETS = HOME + 'assets/'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

/** 화면은 인터넷에서 먼저 받는다. 옛 화면이 남지 않게 하기 위해서다 */
async function page(request) {
  const cache = await caches.open(CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) await cache.put(HOME, response.clone())
    return response
  } catch (error) {
    const saved = await cache.match(HOME)
    if (saved) return saved
    throw error
  }
}

/** 이름에 내용의 지문이 들어 있어 바뀌지 않는 파일. 담아 둔 것을 먼저 쓴다 */
async function asset(request) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  // 라이선스 파일처럼 따로 여는 문서는 첫 화면으로 저장하지 않는다
  if (request.mode === 'navigate' && request.url.split(/[?#]/)[0] === HOME) event.respondWith(page(request))
  else if (request.url.startsWith(ASSETS)) event.respondWith(asset(request))
})

/** 지금 화면이 쓰는 파일을 담고, 옛 버전의 큰 파일을 지운다 */
async function keep(urls) {
  const cache = await caches.open(CACHE)
  const isEntry = url => url.startsWith(ASSETS + 'index-')
  for (const { url } of await cache.keys()) if (isEntry(url) && !urls.includes(url)) await cache.delete(url)
  const missing = []
  for (const url of urls) if (url.startsWith(ASSETS) && !(await cache.match(url))) missing.push(url)
  await cache.addAll(missing)
  if (!(await cache.match(HOME))) await cache.add(HOME)
}

self.addEventListener('message', event => {
  if (Array.isArray(event.data?.keep)) event.waitUntil(keep(event.data.keep))
})
