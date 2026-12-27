import { expect, test } from 'vitest'
import { startSemester } from './semester'
import { makeCourse } from './testCourse'

const graded = makeCourse({ semester: '1-1', grade: 1 })
const blank = makeCourse({ semester: '1-2' })

test('마지막에 보던 학기, 없으면 아직 등급을 넣지 않은 첫 학기를 연다', () => {
  expect(startSemester([graded, blank], '2-2')).toBe('2-2')
  expect(startSemester([graded, blank], null)).toBe('1-2')
  expect(startSemester([graded, makeCourse({ semester: '1-2', grade: 'none' }), makeCourse({ semester: '2-1' })], null)).toBe('2-1')
})

test('빈 과목이 없으면 성적이 있는 마지막 학기, 과목이 없으면 1-1이다', () => {
  expect(startSemester([graded, { ...blank, grade: 2 }], null)).toBe('1-2')
  expect(startSemester([], null)).toBe('1-1')
})
