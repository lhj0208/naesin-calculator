import { expect, test } from 'vitest'
import { makeCourse } from '../testCourse'
import type { AppData } from '../types'
import { fiveByNine } from '../nineGrade'
import { cutToGoal } from './toGoal'

/** 80학점에 등급×학점의 합 154, 1·2학년에 남은 28학점 */
const data: Pick<AppData, 'courses' | 'goal' | 'extra'> = {
  courses: [
    makeCourse({ semester: '1-1', credits: 6, grade: 1 }),
    makeCourse({ semester: '1-2', credits: 74, grade: 2 }),
    makeCourse({ semester: '2-2', credits: 28 }),
  ],
  goal: { target: 3, thirdYearCredits: null },
  extra: { goal: { until: '3-1', credits31: 25, credits32: null, scale: '5', target9: null }, courses: {}, criteria: [], exams: {}, cuts5: {} },
}

test('컷을 두 자료 중 더 엄격한 5등급 평균으로 바꿔 앞으로 필요한 평균을 구한다', () => {
  const { target, solved } = cutToGoal(fiveByNine(1.89), data)!
  expect(target).toBe(1.27)
  expect(solved.result?.kind).toBe('impossible')
  expect(solved.best).toBeCloseTo(207 / 133, 9)
  // 적어 둔 목표 평균 3은 쓰지 않는다
  expect(cutToGoal(fiveByNine(3.3), data)!.solved.result).toEqual({ kind: 'ok', value: expect.closeTo((2.01 * 133 - 154) / 53, 9) })
})

test('5등급 컷이 없으면 null이다', () => {
  expect(cutToGoal(null, data)).toBeNull()
})
