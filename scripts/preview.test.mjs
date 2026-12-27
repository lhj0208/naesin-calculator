import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const html = readFileSync('index.html', 'utf8')
const tag = name => new RegExp(`<meta property="og:${name}" content="([^"]+)"`).exec(html)?.[1]

test('링크 미리보기에 제목, 설명, 이 사이트의 그림이 있다', () => {
  const site = 'https://milky-cute.github.io/naesin-calculator/'
  expect(tag('title')).toBe('내신 계산기')
  expect(tag('description')).toMatch(/성적은 이 기기에만/)
  expect(tag('url')).toBe(site)
  expect(tag('image')?.startsWith(site)).toBe(true)
  expect(existsSync(`public/${tag('image').slice(site.length)}`)).toBe(true)
})

test('첫 화면과 앱 정보가 가리키는 파일이 모두 있다', () => {
  const files = [...html.matchAll(/%BASE_URL%([^"]+)"/g)].map(m => m[1])
  const { icons } = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  expect(files.length).toBeGreaterThan(2)
  for (const file of [...files, ...icons.map(i => i.src)]) expect(existsSync(`public/${file}`), file).toBe(true)
})
