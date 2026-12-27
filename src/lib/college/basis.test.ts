import { describe, expect, test } from 'vitest'
import { nineByRank, positionNine } from '../nineGrade'
import { makeCourse } from '../testCourse'
import { nineText, overallNine, rankNote, resolveBasis } from './basis'

const plain = makeCourse({ credits: 4, grade: 2 })
const ranked = makeCourse({ credits: 4, grade: 1, rank: 8, headcount: 200 })

describe('자동 기준', () => {
  const rankedOf = (used: number, total: number) =>
    Array.from({ length: total }, (_, i) => (i < used ? { ...ranked, id: `r${i}` } : { ...plain, id: `p${i}` }))

  test('등급이 있는 과목 학점의 80% 이상에 석차가 있을 때만 석차다', () => {
    expect(resolveBasis(rankedOf(1, 20), 'auto')).toBe('average')
    expect(resolveBasis(rankedOf(15, 20), 'auto')).toBe('average')
    expect(resolveBasis(rankedOf(16, 20), 'auto')).toBe('rank')
    expect(resolveBasis([ranked], 'auto')).toBe('rank')
    expect(resolveBasis([plain], 'auto')).toBe('average')
    expect(resolveBasis([], 'auto')).toBe('average')
  })

  test('과목 수가 아니라 학점으로 센다', () => {
    expect(resolveBasis([{ ...ranked, credits: 8 }, { ...plain, credits: 2 }], 'auto')).toBe('rank')
    expect(resolveBasis([{ ...ranked, credits: 1 }, { ...ranked, credits: 1 }, plain], 'auto')).toBe('average')
  })

  test('석차가 모자라 평균 기준을 쓰면 이유를 알린다', () => {
    expect(rankNote(rankedOf(1, 20), 'auto')).toBe('석차가 1/20과목뿐이라 평균 기준으로 보여 줘요')
    expect(rankNote(rankedOf(16, 20), 'auto')).toBeNull()
    expect(rankNote([plain], 'auto')).toBeNull()
    expect(rankNote(rankedOf(1, 20), 'average')).toBeNull()
    expect(rankNote(rankedOf(1, 20), 'rank')).toBeNull()
  })

  test('석차가 미완성이거나 잘못됐거나, 등급이 없는 과목의 석차는 세지 않는다', () => {
    expect(resolveBasis([{ ...ranked, headcount: null }], 'auto')).toBe('average')
    expect(resolveBasis([{ ...ranked, rank: 201 }], 'auto')).toBe('average')
    expect(resolveBasis([{ ...ranked, grade: null }], 'auto')).toBe('average')
    expect(resolveBasis([{ ...ranked, grade: 'none' }], 'auto')).toBe('average')
  })

  test('직접 고른 기준이 먼저다', () => {
    expect(resolveBasis([plain, ranked], 'average')).toBe('average')
    expect(resolveBasis([plain], 'rank')).toBe('rank')
  })
})

describe('전 과목 환산값', () => {
  const courses = [plain, ranked, makeCourse({ grade: null }), makeCourse({ grade: 'none' })]

  test('기존 계산과 같은 값에 쓴 과목 수를 붙인다', () => {
    const value = nineByRank(courses).average
    expect(overallNine(courses, 'rank')).toEqual({ nine: { low: value, high: value }, used: 1, total: 2 })
    expect(overallNine(courses, 'average')).toEqual({ nine: positionNine(courses), used: 2, total: 2 })
  })

  test('전 과목 1등급은 표의 맨 끝 묶음이라 이내라고 적는다', () => {
    const at = (grades: (1 | 2)[]) => nineText(overallNine(grades.map(grade => makeCourse({ grade })), 'average'))
    expect(at([1, 1])).toBe('1.39 이내')
    expect(at([1, 2])).toBe('약 2.32')
    expect(nineText(overallNine([ranked], 'rank'))).toBe('1.00')
    expect(nineText(overallNine([], 'average'))).toBe('–')
  })

  test('값이 없는 경우와 3등급보다 낮은 평균', () => {
    expect(overallNine([], 'average')).toEqual({ nine: null, used: 0, total: 0 })
    expect(overallNine([plain], 'rank')).toEqual({ nine: null, used: 0, total: 1 })
    expect(overallNine([{ ...plain, grade: 4 }], 'average').nine).toMatchObject({ low: 6.21, high: 6.71 })
  })
})
