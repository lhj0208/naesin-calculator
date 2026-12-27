import { expect, test } from 'vitest'
import { reducer } from '../state'
import { BACKUP_KEY, backupStatus, markBackup, readBackup } from './backup'
import { createDefaultData } from './defaults'
import { clearOwnKeys, parseData } from './storage'
import { makeStorage } from './testStorage'
import { entryScript, isKakao } from './browser'

const data = reducer(createDefaultData(), { type: 'updateCourse', id: 'default-1-1-1', patch: { grade: 2 } })

test('백업하면 날짜가 남고, 그 뒤 성적이나 대학 목록을 고치면 다시 권한다', () => {
  const s = makeStorage()
  expect(backupStatus(data, readBackup(s))).toBe('none')
  markBackup(s, data, '2026-12-27')
  expect(readBackup(s)?.at).toBe('2026-12-27')
  expect(backupStatus(data, readBackup(s))).toBe('fresh')
  const changes = [
    { type: 'updateCourse', id: 'default-1-1-2', patch: { grade: 1 } },
    { type: 'addUniversity', universityId: 'ajou' },
    { type: 'setGoalPlan', patch: { credits31: 25 } },
  ] as const
  for (const change of changes) expect(backupStatus(reducer(data, change), readBackup(s))).toBe('stale')
})

test('같은 내용이면 다시 읽은 데이터나 순서가 다른 키도 그대로로 본다', () => {
  const s = makeStorage()
  markBackup(s, data, '2026-12-27')
  const parsed = parseData(JSON.stringify(data))
  if (!parsed.ok) throw new Error(parsed.reason)
  expect(backupStatus(parsed.data, readBackup(s))).toBe('fresh')
  const reversed = { ...data, courses: data.courses.map(c => Object.fromEntries(Object.entries(c).reverse()) as unknown as typeof c) }
  expect(backupStatus(reversed, readBackup(s))).toBe('fresh')
})

test('기록이 깨졌으면 백업한 적이 없는 것으로 보고, 초기화하면 지워진다', () => {
  expect(readBackup(makeStorage({ [BACKUP_KEY]: '{"at":1}' }))).toBeNull()
  expect(readBackup(null)).toBeNull()
  const s = makeStorage()
  markBackup(s, data, '2026-12-27')
  clearOwnKeys(s)
  expect(readBackup(s)).toBeNull()
})

test('카카오톡 안에서 열렸는지 안다', () => {
  expect(isKakao('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Mobile/15E148 KAKAOTALK 26.1.0')).toBe(true)
  expect(isKakao('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile/15E148 Safari/604.1')).toBe(false)
})

test('새 버전인지는 첫 화면이 부르는 파일 이름으로 안다', () => {
  const html = (name: string) => `<script type="module" crossorigin src="/naesin-calculator/assets/${name}"></script>`
  expect(entryScript(html('index-AbC_1-2.js'))).toBe('/naesin-calculator/assets/index-AbC_1-2.js')
  expect(entryScript('<script type="module" src="/src/main.tsx"></script>')).toBeNull()
  expect(entryScript('<h1>404</h1>')).toBeNull()
})
