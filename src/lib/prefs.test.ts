import { expect, test } from 'vitest'
import { readView, VIEW_KEY, writeView } from './prefs'
import { clearOwnKeys } from './storage'
import { makeStorage } from './testStorage'

test('마지막에 보던 학기와 닫은 안내를 기억하고, 초기화하면 함께 지워진다', () => {
  const s = makeStorage()
  expect(readView(s)).toEqual({ semester: null, seen: [] })
  writeView(s, { semester: '2-2' })
  writeView(s, { seen: ['a'] })
  expect(readView(s)).toEqual({ semester: '2-2', seen: ['a'] })
  clearOwnKeys(s)
  expect(readView(s)).toEqual({ semester: null, seen: [] })
})

test('깨졌거나 모르는 값은 버리고, 저장소가 막혀도 멈추지 않는다', () => {
  expect(readView(makeStorage({ [VIEW_KEY]: '{' }))).toEqual({ semester: null, seen: [] })
  expect(readView(makeStorage({ [VIEW_KEY]: 'null' }))).toEqual({ semester: null, seen: [] })
  expect(readView(makeStorage({ [VIEW_KEY]: '{"semester":"4-1","seen":[1,"b"]}' }))).toEqual({ semester: null, seen: ['b'] })
  const blocked = { ...makeStorage(), getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
  expect(readView(blocked)).toEqual({ semester: null, seen: [] })
  expect(() => writeView(blocked, { semester: '1-1' })).not.toThrow()
  expect(readView(null)).toEqual({ semester: null, seen: [] })
})
