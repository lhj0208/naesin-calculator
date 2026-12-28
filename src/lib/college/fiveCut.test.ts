import { describe, expect, test } from 'vitest'
import { reducer, type Action } from '../../state'
import { createDefaultData } from '../defaults'
import { fiveCutOf, fiveCutText, goalChoices } from './fiveCut'

test('5등급 컷은 내가 넣은 값, 받은 표의 대학 범위, 9등급 컷을 환산한 범위 순서로 쓴다', () => {
  const inTable = { id: 'a', universityId: 'konkuk', type: '교과' } as const
  const notInTable = { ...inTable, universityId: 'snu' }
  expect(fiveCutOf(inTable, 1.89, { a: 1.4 })).toEqual({ low: 1.4, high: 1.4, from: 'mine' })
  expect(fiveCutOf(inTable, 1.89, {})).toEqual({ low: 1.16, high: 1.43, from: 'table' })
  expect(fiveCutOf(notInTable, 1.89, {})).toEqual({ low: expect.closeTo(1.274, 3), high: expect.closeTo(1.328, 3), from: 'converted' })
  // 9등급 컷이 없거나 환산표보다 높아도 표의 범위나 내가 넣은 값은 있다
  expect(fiveCutOf(inTable, null, {})).toMatchObject({ from: 'table' })
  expect(fiveCutOf(notInTable, null, { a: 1.4 })).toMatchObject({ from: 'mine' })
  expect(fiveCutOf(notInTable, null, {})).toBeNull()
  expect(fiveCutOf(notInTable, 1.12, {})).toBeNull()
})

test('받은 표는 교과전형의 범위라 종합전형에는 쓰지 않는다', () => {
  expect(fiveCutOf({ id: 'a', universityId: 'konkuk', type: '종합' }, 2.42, {})).toMatchObject({ from: 'converted' })
  expect(fiveCutOf({ id: 'a', universityId: 'konkuk', type: '종합' }, null, {})).toBeNull()
})

test('표의 값은 표에 적힌 자리까지 그대로 적는다', () => {
  expect(fiveCutText({ low: 1.84, high: 2.215, from: 'table' })).toBe('1.84~2.215')
  expect(fiveCutText({ low: 1.274, high: 1.328, from: 'converted' })).toBe('1.27~1.33')
})

describe('목표로 고를 수 있는 내 대학의 컷', () => {
  const data = (
    [
      { type: 'addUniversity', universityId: 'yonsei' },
      { type: 'addUniversity', universityId: 'konkuk' },
      { type: 'addUniversity', universityId: 'uos' },
      { type: 'toggleStar', id: 'konkuk-1' },
    ] as Action[]
  ).reduce(reducer, createDefaultData())
  const pick = (d: typeof data, scale: '5' | '9') => goalChoices(d, scale).map(c => [c.id, c.isStarred, c.value])

  test('별표한 전형이 먼저 나오고 한 번만 나온다', () => {
    const choices = goalChoices(data, '5')
    expect(choices[0]).toMatchObject({ id: 'konkuk-1', isStarred: true, value: 1.16, name: '건국대 KU지역균형' })
    expect(new Set(choices.map(c => c.id)).size).toBe(choices.length)
  })

  test('9등급제면 입결 숫자를 그대로 주고, 평균만 공개된 전형도 고를 수 있다', () => {
    expect(pick(data, '9')[0]).toEqual(['konkuk-1', true, 1.89])
    expect(pick(data, '9')).toContainEqual(['uos-1', false, 1.72])
  })

  test('바꿀 수 없는 컷은 빼지만, 5등급 컷을 직접 넣으면 5등급제에서 고를 수 있다', () => {
    const ids = (d: typeof data, scale: '5' | '9') => goalChoices(d, scale).map(c => c.id)
    // 입결이 없는 종합전형
    expect(ids(data, '5')).not.toContain('yonsei-3')
    // 9등급 컷이 환산표 밖이어도 받은 표에 있는 대학이면 고를 수 있다
    expect(pick(data, '5')).toContainEqual(['yonsei-1', false, 1.04])
    expect(ids(data, '9')).not.toContain('yonsei-1')
    const mine = reducer(data, { type: 'setCut5', id: 'yonsei-1', cut: 1.02 })
    expect(pick(mine, '5')).toContainEqual(['yonsei-1', false, 1.02])
  })
})
