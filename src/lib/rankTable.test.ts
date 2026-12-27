import { describe, expect, test } from 'vitest'
import { CUTS5, gradeFromRank, rankTable, toNextGrade } from './rankGrade'

test('수강자 수로 등급마다 마지막 등수를 구한다', () => {
  expect(rankTable(178)).toEqual([18, 61, 117, 160, 178])
  expect(rankTable(230)).toEqual([23, 78, 152, 207, 230])
  // 인원이 적으면 어떤 등급은 아무도 없다
  expect(rankTable(3)).toEqual([0, 1, 2, 3, 3])
  expect(rankTable(1)).toEqual([0, 0, 1, 1, 1])
})

test('잘못된 수강자 수는 null이다', () => {
  expect([rankTable(0), rankTable(1.5), rankTable(-3)]).toEqual([null, null, null])
})

test('윗 등급까지 몇 명 남았는지 구한다', () => {
  expect(toNextGrade({ rank: 20, tieCount: null, headcount: 178 })).toBe(2)
  expect(toNextGrade({ rank: 19, tieCount: 1, headcount: 178 })).toBe(1)
  expect(toNextGrade({ rank: 61, tieCount: 1, headcount: 178 })).toBe(43)
})

test('1등급이거나, 석차가 잘못됐거나, 동점자 때문에 밀렸으면 말하지 않는다', () => {
  expect(toNextGrade({ rank: 18, tieCount: 1, headcount: 178 })).toBeNull()
  expect(toNextGrade({ rank: 200, tieCount: 1, headcount: 178 })).toBeNull()
  expect(toNextGrade({ rank: 1, tieCount: 19, headcount: 96 })).toBeNull()
})

describe('공식 예시와 경계', () => {
  test.each([
    [18, 1, 178, 1],
    [19, 1, 178, 2],
    [41, 1, 120, 2],
    [49, 1, 484, 2],
    [49, 1, 486, 1],
    [1, 19, 96, 2],
    [2, 15, 120, 1],
  ])('%i등, 동점 %i명, 수강자 %i명 → %i등급', (rank, tieCount, headcount, grade) => {
    expect(gradeFromRank({ rank, tieCount, headcount }, CUTS5)).toBe(grade)
  })
})
