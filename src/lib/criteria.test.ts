import { describe, expect, test } from 'vitest'
import { average } from './average'
import { criterionAverage, included } from './criteria'
import { makeCourse } from './testCourse'
import type { CourseExtra } from './types'

const out: CourseExtra = { kind: null, achievement: null, excluded: true }

test('뺀 과목만 비교용 평균에서 빠진다', () => {
  // 80학점, 등급×학점의 합 154. 한국사 3학점은 3등급이다
  const courses = [makeCourse({ credits: 9, grade: 1 }), makeCourse({ credits: 68, grade: 2 }), makeCourse({ id: 'h', name: '한국사1', credits: 3, grade: 3 })]
  expect(average(courses)).toBe(154 / 80)
  expect(average(included(courses, { h: out }))).toBeCloseTo(145 / 77, 9)
  expect(average(included(courses, { h: { ...out, excluded: false } }))).toBe(154 / 80)
  expect(average(included(courses, Object.fromEntries(courses.map(c => [c.id, out]))))).toBeNull()
})

describe('내 기준', () => {
  const courses = [
    makeCourse({ semester: '1-1', group: '국어', grade: 1 }),
    makeCourse({ semester: '1-2', group: '사회', grade: 5 }),
    makeCourse({ semester: '2-1', group: '수학', grade: 3 }),
  ]
  const criterion = { id: 'c', name: '가상 기준', groups: null, weights: null }

  test('교과만 고르면 그 교과의 학점 가중평균이다', () => {
    expect(criterionAverage(courses, criterion)).toEqual({ value: 3, missingYears: [] })
    expect(criterionAverage(courses, { ...criterion, groups: ['국어', '수학'] })).toEqual({ value: 2, missingYears: [] })
    expect(criterionAverage(courses, { ...criterion, groups: ['영어'] })).toEqual({ value: null, missingYears: [] })
  })

  test('학년 평균에 비율을 곱하고, 성적이 없는 학년은 빼고 다시 나눈다', () => {
    const weighted = { ...criterion, groups: ['국어', '수학'] as ('국어' | '수학')[], weights: [20, 40, 40] as [number, number, number] }
    // (1×20 + 3×40) ÷ 60
    expect(criterionAverage(courses, weighted)).toEqual({ value: expect.closeTo(140 / 60, 9), missingYears: [3] })
    expect(criterionAverage(courses, { ...weighted, weights: [100, 0, 0] })).toEqual({ value: 1, missingYears: [] })
  })

  test('비율이 모두 0이거나 비율이 있는 학년에 성적이 없으면 값이 없다', () => {
    expect(criterionAverage(courses, { ...criterion, weights: [0, 0, 0] }).value).toBeNull()
    expect(criterionAverage(courses, { ...criterion, weights: [0, 0, 100] })).toEqual({ value: null, missingYears: [3] })
  })
})
