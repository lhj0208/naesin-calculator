import { describe, expect, test } from 'vitest'
import { reducer, type Action } from '../../state'
import { createDefaultData } from '../defaults'
import { fiveCutOf, goalChoices } from './fiveCut'

test('5등급 컷은 내가 넣은 값이 먼저고, 없으면 9등급 컷을 환산한 범위다', () => {
  expect(fiveCutOf('a', 1.89, {})).toEqual({ low: expect.closeTo(1.274, 3), high: expect.closeTo(1.328, 3), isMine: false })
  expect(fiveCutOf('a', 1.89, { a: 1.4 })).toEqual({ low: 1.4, high: 1.4, isMine: true })
  // 9등급 컷이 없거나 표보다 높아도 직접 넣을 수 있다
  expect(fiveCutOf('a', null, { a: 1.4 })).toEqual({ low: 1.4, high: 1.4, isMine: true })
  expect(fiveCutOf('a', null, {})).toBeNull()
  expect(fiveCutOf('a', 1.12, {})).toBeNull()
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
    expect(choices[0]).toMatchObject({ id: 'konkuk-1', isStarred: true, value: 1.27, name: '건국대 KU지역균형' })
    expect(new Set(choices.map(c => c.id)).size).toBe(choices.length)
  })

  test('9등급제면 입결 숫자를 그대로 주고, 평균만 공개된 전형도 고를 수 있다', () => {
    expect(pick(data, '9')[0]).toEqual(['konkuk-1', true, 1.89])
    expect(pick(data, '9')).toContainEqual(['uos-1', false, 1.72])
  })

  test('바꿀 수 없는 컷은 빼지만, 5등급 컷을 직접 넣으면 5등급제에서 고를 수 있다', () => {
    const ids = (d: typeof data, scale: '5' | '9') => goalChoices(d, scale).map(c => c.id)
    expect(ids(data, '5')).not.toContain('yonsei-1')
    expect(ids(data, '9')).not.toContain('yonsei-1')
    const mine = reducer(data, { type: 'setCut5', id: 'yonsei-1', cut: 1.02 })
    expect(pick(mine, '5')).toContainEqual(['yonsei-1', false, 1.02])
  })
})
