import { expect, test } from 'vitest'
import { makeCourse } from '../testCourse'
import type { AppData } from '../types'
import { cutToGoal } from './toGoal'

/** 80학점에 등급×학점의 합 154, 1·2학년에 남은 28학점 */
const data: Pick<AppData, 'courses' | 'goal' | 'extra'> = {
  courses: [
    makeCourse({ semester: '1-1', credits: 6, grade: 1 }),
    makeCourse({ semester: '1-2', credits: 74, grade: 2 }),
    makeCourse({ semester: '2-2', credits: 28 }),
  ],
  goal: { target: 3, thirdYearCredits: null },
  extra: { goal: { until: '3-1', credits31: 25, credits32: null }, courses: {}, criteria: [], exams: {} },
}

test('컷을 두 자료 중 더 엄격한 5등급 평균으로 바꿔 앞으로 필요한 평균을 구한다', () => {
  const { five, target, solved } = cutToGoal(1.89, data)!
  expect(five).toEqual({ low: expect.closeTo(1.249, 3), high: expect.closeTo(1.328, 3) })
  expect(target).toBe(1.25)
  expect(solved.result?.kind).toBe('impossible')
  expect(solved.best).toBeCloseTo(207 / 133, 9)
  // 적어 둔 목표 평균 3은 쓰지 않는다
  expect(cutToGoal(3.3, data)!.solved.result).toEqual({ kind: 'ok', value: expect.closeTo((2 * 133 - 154) / 53, 9) })
})

test('컷이 없거나 표 밖이면 null이다', () => {
  expect(cutToGoal(null, data)).toBeNull()
  expect(cutToGoal(1.12, data)).toBeNull()
})
