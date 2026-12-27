import { describe, expect, test } from 'vitest'
import { fiveByNine, NINE_TABLE_MIN, nineByAverage, nineByRank, topPercent } from './nineGrade'
import { makeCourse } from './testCourse'

describe('평균 기준', () => {
  test('경기와 부산 자료의 값을 범위로 돌려준다', () => {
    expect(nineByAverage(2)).toEqual({ low: 3.11, high: 3.3, busanOnly: false })
    expect(nineByAverage(1.5)).toEqual({ low: 2.2, high: 2.39, busanOnly: false })
    expect(nineByAverage(3)).toEqual({ low: 4.72, high: 5.03, busanOnly: false })
  })

  test('표의 줄 사이는 직선으로 잇는다', () => {
    const nine = nineByAverage(1.93)!
    expect(nine.high).toBeCloseTo(3.168, 3)
    expect(nine.low).toBeCloseTo(2.967, 3)
    // 1.167처럼 경기 자료에서 확인하지 못한 줄도 앞뒤 값으로 잇는다
    expect(nineByAverage(1.1665)!.low).toBeCloseTo((1.24 + 1.9) / 2, 3)
  })

  test('경기 자료가 끝나는 4.50을 넘으면 부산 값 하나만 쓴다', () => {
    expect(nineByAverage(4.5)).toEqual({ low: 6.93, high: expect.closeTo(7.855, 9), busanOnly: false })
    expect(nineByAverage(4.6)).toEqual({ low: expect.closeTo(8.084, 9), high: expect.closeTo(8.084, 9), busanOnly: true })
    expect(nineByAverage(5)).toEqual({ low: 9, high: 9, busanOnly: true })
  })

  test('전 과목 1등급에서도 두 자료를 모두 쓸 수 있는 가장 작은 컷이 최솟값이다', () => {
    expect(nineByAverage(1)).toEqual({ low: 1.24, high: NINE_TABLE_MIN, busanOnly: false })
    expect(NINE_TABLE_MIN).toBe(1.28)
  })

  test('어떤 평균에서도 낮은 값이 높은 값보다 크지 않고, 평균이 나빠지면 둘 다 커진다', () => {
    let before = nineByAverage(1)!
    for (let hundredths = 101; hundredths <= 500; hundredths++) {
      const nine = nineByAverage(hundredths / 100)!
      expect(nine.low).toBeLessThanOrEqual(nine.high)
      expect(nine.high).toBeGreaterThan(before.high)
      expect(nine.low).toBeGreaterThan(before.low)
      before = nine
    }
  })

  test('값이 없으면 null이다', () => {
    expect(nineByAverage(null)).toBeNull()
  })
})

describe('9등급제 컷을 5등급 평균으로', () => {
  test('두 자료의 값을 범위로 돌려준다', () => {
    const five = fiveByNine(1.89)!
    expect(five.low).toBeCloseTo(1.249, 3)
    expect(five.high).toBeCloseTo(1.328, 3)
    expect(fiveByNine(3.3)).toEqual({ low: 2, high: expect.closeTo(2.122, 3) })
  })

  test('한 자료에라도 없는 컷은 바꾸지 않는다', () => {
    expect(fiveByNine(1.27)).toBeNull()
    expect(fiveByNine(1.28)).toEqual({ low: 1, high: expect.closeTo(1.02, 2) })
    expect(fiveByNine(7)).toBeNull()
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
