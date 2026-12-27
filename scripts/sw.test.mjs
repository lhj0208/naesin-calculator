import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, test } from 'vitest'

const HOME = 'https://example.test/naesin-calculator/'
const html = name => `<script type="module" src="/naesin-calculator/assets/${name}.js"></script>`

/** 서비스 워커를 가짜 인터넷, 가짜 저장 공간과 함께 돌린다 */
function start({ net, stored = {}, full = false, noCache = false }) {
  const store = new Map(Object.entries(stored))
  const listeners = {}
  const urlOf = r => (typeof r === 'string' ? r : r.url)
  const cache = {
    match: async r => (store.has(urlOf(r)) ? new Response(store.get(urlOf(r))) : undefined),
    put: async (r, response) => {
      if (full) throw new Error('QuotaExceededError')
      store.set(urlOf(r), await response.text())
    },
    keys: async () => [...store.keys()].map(url => ({ url })),
    delete: async r => store.delete(urlOf(r)),
  }
  const self = { location: `${HOME}sw.js`, addEventListener: (type, f) => (listeners[type] = f), skipWaiting() {}, clients: { claim() {} } }
  const fetch = async r => {
    if (!(urlOf(r) in net)) throw new TypeError('offline')
    return new Response(net[urlOf(r)])
  }
  const caches = { open: async () => (noCache ? Promise.reject(new Error('blocked')) : cache) }
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, caches, fetch, URL, Response, Promise })
  const waits = []
  const waitUntil = p => void waits.push(p)
  return {
    store,
    async get(url, mode = 'no-cors') {
      let answer
      listeners.fetch({ request: { url, mode, method: 'GET' }, respondWith: p => (answer = p), waitUntil })
      const text = await (await answer)?.text()
      await Promise.all(waits)
      return text
    },
    async keep(urls) {
      listeners.message({ data: { keep: urls }, waitUntil })
      await Promise.allSettled(waits)
    },
  }
}

const [oldJs, newJs] = ['index-old', 'index-new'].map(name => `${HOME}assets/${name}.js`)

describe('인터넷이 있을 때', () => {
  test.each([['저장 공간이 가득 참', { full: true }], ['저장 공간을 열 수 없음', { noCache: true }]])('%s: 받은 새 화면과 파일을 그대로 쓴다', async (_name, broken) => {
    const sw = start({ net: { [HOME]: html('index-new'), [newJs]: 'new' }, stored: { [HOME]: html('index-old') }, ...broken })
    expect(await sw.get(HOME, 'navigate')).toBe(html('index-new'))
    expect(await sw.get(newJs)).toBe('new')
  })

  test('다른 문서나 다른 사이트의 요청은 건드리지 않는다', async () => {
    const sw = start({ net: {} })
    expect(await sw.get(`${HOME}pretendard-LICENSE.txt`, 'navigate')).toBeUndefined()
    expect(await sw.get('https://example.test/other/', 'navigate')).toBeUndefined()
  })
})

describe('인터넷이 없을 때', () => {
  test('담아 둔 화면과 파일로 열린다', async () => {
    const online = start({ net: { [HOME]: html('index-new'), [newJs]: 'new' } })
    await online.keep([newJs])
    const offline = start({ net: {}, stored: Object.fromEntries(online.store) })
    expect(await offline.get(HOME, 'navigate')).toBe(html('index-new'))
    expect(await offline.get(newJs)).toBe('new')
  })

  test('새 화면만 받고 파일을 받다 끊기면 예전 화면을 지킨다', async () => {
    const stored = { [HOME]: html('index-old'), [oldJs]: 'old' }
    const sw = start({ net: { [HOME]: html('index-new') }, stored })
    await sw.get(HOME, 'navigate')
    await sw.keep([newJs])
    expect(Object.fromEntries(sw.store)).toEqual(stored)
  })

  test('새 버전을 다 담은 뒤에만 옛 파일을 지운다', async () => {
    const sw = start({ net: { [HOME]: html('index-new'), [newJs]: 'new' }, stored: { [HOME]: html('index-old'), [oldJs]: 'old' } })
    await sw.keep([newJs])
    expect(Object.fromEntries(sw.store)).toEqual({ [HOME]: html('index-new'), [newJs]: 'new' })
  })
})
