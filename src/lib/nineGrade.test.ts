import { describe, expect, test } from 'vitest'
import {
  averagesOf,
  comparisonNine,
  convert,
  fiveByNine,
  NINE_TABLE_MAX,
  NINE_TABLE_MIN,
  nineByRank,
  positionNine,
  TABLES,
  topPercent,
  type TableId,
} from './nineGrade'
import { makeCourse } from './testCourse'
import type { Course, Grade5, SemesterId } from './types'

const only = (id: TableId, avg: number) => convert([id], { all: avg, core: avg })
const near = (low: number, high = low) => ({ low: expect.closeTo(low, 2), high: expect.closeTo(high, 2) })
/** 학기마다 국어 한 과목 */
const semesters = (grades: Partial<Record<SemesterId, Grade5>>): Course[] =>
  Object.entries(grades).map(([semester, grade]) => makeCourse({ semester: semester as SemesterId, grade }))

describe('환산표', () => {
  test.each<[TableId, number, number, number]>([
    ['pen', 1, 1, 1.18],
    ['pen', 1.5, 2.26, 2.36],
    ['pen', 2, 3.18, 3.28],
    ['pen', 3, 4.98, 5.08],
    ['pen', 4.5, 7.67, 7.77],
    ['busan', 1.5, 2.39, 2.39],
    ['busan', 1.93, 3.17, 3.17],
    ['gyeonggi3', 2, 3.11, 3.11],
    ['gyeonggi2', 1.583, 2.46, 2.46],
    ['gyeonggi2', 1, 1.39, 1.39],
  ])('%s %f → %f~%f', (id, avg, low, high) => {
    expect(only(id, avg)).toMatchObject(near(low, high))
  })

  test('표가 끝난 뒤의 평균은 바꾸지 않는다', () => {
    expect(only('gyeonggi2', 3.5)).toBeNull()
    expect(only('gyeonggi3', 4.6)).toBeNull()
    expect(convert(['pen'], { all: null, core: null })).toBeNull()
  })

  test('평균이 나빠지면 9등급 값도 나빠지고, 낮은 값이 높은 값보다 크지 않다', () => {
    for (const id of Object.keys(TABLES) as TableId[]) {
      const { rows } = TABLES[id]
      rows.forEach(([avg, low, high], i) => {
        expect(low).toBeLessThanOrEqual(high)
        if (i === 0) return
        expect(avg).toBeGreaterThan(rows[i - 1][0])
        expect(low).toBeGreaterThan(rows[i - 1][1])
        expect(high).toBeGreaterThan(rows[i - 1][2])
      })
    }
  })

  test('자료마다 만든 기준에 맞는 평균을 넣어 한 범위로 묶는다', () => {
    // 전 과목 학점 가중평균 1.35, 국영수사과 단순평균 1.40
    expect(convert(['pen', 'gyeonggi3'], { all: 1.35, core: 1.4 })).toEqual({ ...near(1.96, 2.06), tables: ['pen', 'gyeonggi3'] })
    // 국영수사과 성적이 없으면 경기 자료를 뺀다
    expect(convert(['pen', 'gyeonggi3'], { all: 1.35, core: null })).toMatchObject({ tables: ['pen'] })
  })
})

test('전 과목은 학점 가중평균, 국영수사과는 학점을 곱하지 않은 평균이다', () => {
  const courses = [
    makeCourse({ group: '국어', credits: 4, grade: 1 }),
    makeCourse({ group: '사회', credits: 2, grade: 4 }),
    makeCourse({ group: '기타', credits: 4, grade: 5 }),
    makeCourse({ group: '과학', credits: 1, grade: 'none' }),
  ]
  expect(averagesOf(courses)).toEqual({ all: 3.2, core: 2.5 })
  expect(averagesOf([courses[2]])).toEqual({ all: 5, core: null })
  expect(averagesOf([])).toEqual({ all: null, core: null })
})

describe('지금 위치', () => {
  test('쌓인 학기 수에 맞는 자료를 쓴다', () => {
    const tables = (grades: Parameters<typeof semesters>[0]) => positionNine(semesters(grades))?.tables
    expect(tables({ '1-1': 2 })).toEqual(['gyeonggi2'])
    expect(tables({ '1-1': 2, '1-2': 2 })).toEqual(['gyeonggi2'])
    expect(tables({ '1-1': 2, '1-2': 2, '2-1': 2 })).toEqual(['busan', 'gyeonggi3'])
    expect(tables({ '1-1': 2, '1-2': 2, '2-1': 2, '2-2': 2 })).toEqual(['busan', 'gyeonggi3'])
    expect(tables({ '1-1': 2, '1-2': 2, '2-1': 2, '2-2': 2, '3-1': 2 })).toEqual(['pen', 'gyeonggi3'])
  })

  test('1학년의 전 과목 1등급은 1.39이고, 세 학기가 쌓이면 1.24~1.28이다', () => {
    expect(positionNine(semesters({ '1-1': 1, '1-2': 1 }))).toMatchObject({ low: 1.39, high: 1.39, isTop: true })
    expect(positionNine(semesters({ '1-1': 1, '1-2': 1, '2-1': 1 }))).toMatchObject({ low: 1.24, high: 1.28, isTop: true })
    expect(positionNine(semesters({ '1-1': 1, '1-2': 2 }))?.isTop).toBe(false)
  })

  test('등급을 넣지 않은 학기는 세지 않는다', () => {
    const courses = [...semesters({ '1-1': 2 }), makeCourse({ semester: '1-2' }), makeCourse({ semester: '2-1', grade: 'none' })]
    expect(positionNine(courses)?.tables).toEqual(['gyeonggi2'])
  })

  test('경기 두 학기 표에 없는 평균이나 국영수사과가 없는 성적은 다른 자료로 구한다', () => {
    expect(positionNine(semesters({ '1-1': 4 }))?.tables).toEqual(['busan', 'gyeonggi3'])
    expect(positionNine([makeCourse({ group: '기타', grade: 2 })])?.tables).toEqual(['busan'])
    expect(positionNine([])).toBeNull()
  })
})

test('입결과 견줄 때는 학기 수와 상관없이 3-1 기준 자료를 쓴다', () => {
  expect(comparisonNine(semesters({ '1-1': 1 }))).toEqual({ low: 1, high: NINE_TABLE_MIN, tables: ['pen', 'gyeonggi3'] })
  expect(comparisonNine(semesters({ '1-1': 2 }))).toMatchObject(near(3.11, 3.28))
  expect(comparisonNine(semesters({ '1-1': 5 }))).toEqual({ low: 8.95, high: 9, tables: ['pen'] })
  expect(NINE_TABLE_MIN).toBe(1.24)
  expect(NINE_TABLE_MAX).toBe(6.93)
})

describe('9등급제 컷을 5등급 평균으로', () => {
  test('3-1 기준 자료의 범위를 돌려준다. low가 더 엄격한 값이다', () => {
    expect(fiveByNine(1.89)).toEqual({ low: expect.closeTo(1.274, 3), high: expect.closeTo(1.328, 3) })
    expect(fiveByNine(3)).toEqual({ low: expect.closeTo(1.847, 3), high: expect.closeTo(1.946, 3) })
  })

  test('한 자료에라도 없는 컷은 바꾸지 않는다', () => {
    expect(fiveByNine(1.23)).toBeNull()
    expect(fiveByNine(1.24)).toMatchObject({ low: 1 })
    expect(fiveByNine(7)).toBeNull()
  })

  test('바꾼 값을 되돌리면 원래 컷을 품는다', () => {
    for (let c = 124; c <= 690; c += 7) {
      const { low, high } = fiveByNine(c / 100)!
      expect(low).toBeLessThanOrEqual(high)
      expect(convert(['pen', 'gyeonggi3'], { all: low, core: low })!.low).toBeLessThanOrEqual(c / 100 + 1e-9)
      expect(convert(['pen', 'gyeonggi3'], { all: high, core: high })!.high).toBeGreaterThanOrEqual(c / 100 - 1e-9)
    }
  })
})

test('상위 몇 %인지는 부산 자료의 분포로 구한다', () => {
  expect(topPercent(1.93)).toBeCloseTo(14.86, 2)
  expect([topPercent(1), topPercent(2), topPercent(5)]).toEqual([0.68, 16.58, 100])
})

test('석차 기준: 석차가 있는 과목만 가중평균하고 나머지는 제외 수로 센다', () => {
  const courses = [
    makeCourse({ credits: 4, grade: 1, rank: 8, headcount: 200 }),
    makeCourse({ credits: 2, grade: 1, rank: 9, headcount: 200 }),
    makeCourse({ credits: 4, grade: 2 }),
    makeCourse({ credits: 4, grade: null, rank: 1, headcount: 200 }),
  ]
  expect(nineByRank(courses)).toEqual({ average: 8 / 6, used: 2, excluded: 1 })
})

test('석차 기준: 잘못된 석차는 제외하고, 쓸 과목이 없으면 null이다', () => {
  expect(nineByRank([makeCourse({ grade: 1, rank: 201, headcount: 200 })])).toEqual({ average: null, used: 0, excluded: 1 })
  expect(nineByRank([])).toEqual({ average: null, used: 0, excluded: 0 })
})
