// 인터넷이 없어도 마지막으로 연 화면이 열리게 한다. 이 사이트의 파일만 다루고 다른 곳에는 아무것도 보내지 않는다.
// 담아 두는 일이 실패해도(저장 공간 부족 등) 인터넷에서 받은 것은 그대로 보여준다.
const CACHE = 'naesin-calculator-1'
const HOME = new URL('./', self.location).href
const ASSETS = HOME + 'assets/'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

async function saved(request) {
  try {
    return await (await caches.open(CACHE)).match(request)
  } catch {
    return undefined
  }
}

/** 화면은 늘 인터넷에서 먼저 받는다. 옛 화면이 남지 않게 하기 위해서다 */
async function page(request) {
  try {
    return await fetch(request)
  } catch (error) {
    const old = await saved(HOME)
    if (old) return old
    throw error
  }
}

/** 이름에 내용의 지문이 들어 있어 바뀌지 않는 파일. 담아 둔 것을 먼저 쓴다 */
async function asset(event) {
  const old = await saved(event.request)
  if (old) return old
  const response = await fetch(event.request)
  if (response.ok) {
    const copy = response.clone()
    event.waitUntil(
      caches
        .open(CACHE)
        .then(cache => cache.put(event.request, copy))
        .catch(() => {}),
    )
  }
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  if (request.mode === 'navigate' && request.url.split(/[?#]/)[0] === HOME) event.respondWith(page(request))
  else if (request.url.startsWith(ASSETS)) event.respondWith(asset(event))
})

async function download(url) {
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) throw new Error(url)
  return response
}

/**
 * 지금 화면이 쓰는 파일을 모두 담은 뒤에만 화면을 바꾸고 옛 버전의 큰 파일을 지운다.
 * 도중에 끊기면 예전에 담아 둔 버전이 그대로 남는다.
 */
async function keep(urls) {
  const cache = await caches.open(CACHE)
  const files = urls.filter(url => url.startsWith(ASSETS))
  const isEntry = url => url.startsWith(ASSETS + 'index-')
  for (const url of files) if (!(await cache.match(url))) await cache.put(url, await download(url))

  // 그 사이 새 버전이 올라왔으면 화면과 파일의 짝이 맞지 않으므로 다음에 담는다
  const home = await download(HOME)
  const html = await home.clone().text()
  if (!files.some(url => isEntry(url) && html.includes(url.slice(ASSETS.length)))) return
  await cache.put(HOME, home)
  for (const { url } of await cache.keys()) if (isEntry(url) && !files.includes(url)) await cache.delete(url)
}

self.addEventListener('message', event => {
  if (Array.isArray(event.data?.keep)) event.waitUntil(keep(event.data.keep).catch(() => {}))
})
