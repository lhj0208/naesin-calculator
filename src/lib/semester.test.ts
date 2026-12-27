import { expect, test } from 'vitest'
import { examCourse, previousSemester, startSemester } from './semester'
import { makeCourse } from './testCourse'

const graded = makeCourse({ semester: '1-1', grade: 1 })
const blank = makeCourse({ semester: '1-2' })

test('마지막에 보던 학기, 없으면 아직 등급을 넣지 않은 첫 학기를 연다', () => {
  expect(startSemester([graded, blank], '2-2')).toBe('2-2')
  expect(startSemester([graded, blank], null)).toBe('1-2')
  expect(startSemester([graded, makeCourse({ semester: '1-2', grade: 'none' }), makeCourse({ semester: '2-1' })], null)).toBe('2-1')
})

test('기말 계산은 아직 등급이 없는 과목부터 연다', () => {
  const later = makeCourse({ semester: '2-1' })
  expect(examCourse([graded, blank, later], '2-1')).toBe(later)
  expect(examCourse([graded, blank], '1-1')).toBe(blank)
  expect(examCourse([graded], '1-1')).toBe(graded)
  expect(examCourse([], '1-1')).toBeUndefined()
})

test('과목을 복사해 올 바로 앞 학기를 찾는다', () => {
  const courses = [graded, makeCourse({ semester: '1-2', name: '' }), makeCourse({ semester: '3-1' })]
  expect(previousSemester(courses, '2-1')).toBe('1-1')
  expect(previousSemester(courses, '1-1')).toBeNull()
  expect(previousSemester(courses, '3-1')).toBe('1-1')
  expect(previousSemester([], '3-2')).toBeNull()
})

test('빈 과목이 없으면 성적이 있는 마지막 학기, 과목이 없으면 1-1이다', () => {
  expect(startSemester([graded, { ...blank, grade: 2 }], null)).toBe('1-2')
  expect(startSemester([], null)).toBe('1-1')
})
