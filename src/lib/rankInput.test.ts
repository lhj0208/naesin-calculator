import { expect, test } from 'vitest'
import { gradeToFill, parseRank } from './rankGrade'
import { makeCourse } from './testCourse'

test('학교가 쓰는 "석차(동점자 수)" 표기를 나눠 읽는다', () => {
  expect(parseRank('12(3)')).toEqual({ rank: 12, tieCount: 3 })
  expect(parseRank(' 12 ( 3 ) ')).toEqual({ rank: 12, tieCount: 3 })
  expect(parseRank('12')).toEqual({ rank: 12, tieCount: null })
  expect(['', '12(', '12()', '(3)', '0', '12(0)', '1.5', '12(3)4'].map(parseRank)).toEqual(Array(8).fill(null))
})

test('등급이 비었을 때만 석차로 구한 등급을 채운다', () => {
  const ranked = { rank: 24, headcount: 230 }
  expect(gradeToFill(makeCourse(ranked))).toBe(2)
  expect(gradeToFill(makeCourse({ ...ranked, grade: 1 }))).toBeNull()
  expect(gradeToFill(makeCourse({ ...ranked, grade: 'none' }))).toBeNull()
  expect(gradeToFill(makeCourse({ rank: 24 }))).toBeNull()
  expect(gradeToFill(makeCourse({ rank: 24, headcount: 23 }))).toBeNull()
})
