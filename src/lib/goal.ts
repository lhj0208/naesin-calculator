import { totals } from './average'
import { fiveByNine } from './nineGrade'
import type { Course, Goal, GoalPlan, SemesterId } from './types'

const EPSILON = 1e-9

const isThirdYear = (c: Course) => c.semester.startsWith('3')

const ungradedCredits = (courses: Course[]) => courses.reduce((sum, c) => (c.grade === null ? sum + c.credits : sum), 0)

/** 1·2학년 미입력 과목의 학점 합 */
export function earlyRemaining(courses: Course[]): number {
  return ungradedCredits(courses.filter(c => !isThirdYear(c)))
}

/** 학기 전체의 예상 학점(등급 없는 과목 제외)에서 이미 등급을 넣은 학점을 뺀다. 표에 있는 학점이 더 많으면 표를 따른다 */
function remainingOf(courses: Course[], expected: number | null): { credits: number; missing: boolean } {
  const graded = totals(courses).credits
  const listed = graded + ungradedCredits(courses)
  return {
    credits: Math.max(expected ?? 0, listed) - graded,
    missing: expected === null && listed === 0,
  }
}

/** expected는 3학년 전체 예상 학점. missing이면 3학년이 빠진 계산이다 */
export const thirdYearRemaining = (courses: Course[], expected: number | null) => remainingOf(courses.filter(isThirdYear), expected)

export type Required = { kind: 'noRemaining' } | { kind: 'impossible' | 'secured' | 'ok'; value: number }

/** 목표 평균을 맞추려면 남은 학점에서 받아야 하는 평균 */
export function requiredAverage(input: { credits: number; points: number; remaining: number; target: number }): Required {
  const { credits, points, remaining, target } = input
  if (remaining <= 0) return { kind: 'noRemaining' }
  const value = (target * (credits + remaining) - points) / remaining
  if (value < 1 - EPSILON) return { kind: 'impossible', value }
  if (value > 5 + EPSILON) return { kind: 'secured', value }
  return { kind: 'ok', value }
}

export interface Solved {
  early: number
  s31: number
  s32: number
  /** 계산에 쓴 남은 학점의 합 */
  remaining: number
  /** 예전에 적은 3학년 전체 학점을 썼으면 그 값 */
  wholeYear: number | null
  /** 과목도 예상 학점도 없어 계산에서 빠진 3학년 학기 */
  missing: GoalPlan['until'][]
  /** 남은 학점이 모두 1등급일 때의 평균 */
  best: number | null
  result: Required | null
}

export interface GoalTarget {
  /** 계산에 쓸 5등급제 목표 평균 */
  target: number | null
  /** 9등급제로 적었을 때 두 자료로 바꾼 5등급 범위 */
  five: { low: number; high: number } | null
  /** 9등급제로 적었는데 두 자료에 없는 값 */
  outOfTable: boolean
}

/** 두 자료 중 더 엄격한 5등급 평균을 둘째 자리로 반올림한 목표 */
export const strictTarget = ({ low }: { low: number }) => Math.round(low * 100) / 100

export function goalTarget(goal: Goal, { scale, target9 }: GoalPlan): GoalTarget {
  if (scale === '5') return { target: goal.target, five: null, outOfTable: false }
  const five = target9 === null ? null : fiveByNine(target9)
  return { target: five && strictTarget(five), five, outOfTable: target9 !== null && five === null }
}

export function solveGoal(courses: Course[], goal: Goal, plan: GoalPlan): Solved {
  const inSemester = (s: SemesterId) => courses.filter(c => c.semester === s)
  const isFull = plan.until === '3-2'
  const early = earlyRemaining(courses)
  const s31 = remainingOf(inSemester('3-1'), plan.credits31)
  const s32 = remainingOf(inSemester('3-2'), plan.credits32)
  const isOldValue = isFull && plan.credits31 === null && plan.credits32 === null && goal.thirdYearCredits !== null
  const third = isOldValue ? thirdYearRemaining(courses, goal.thirdYearCredits).credits : s31.credits + (isFull ? s32.credits : 0)
  const remaining = early + third

  const { credits, points } = totals(isFull ? courses : courses.filter(c => c.semester !== '3-2'))
  const all = credits + remaining
  return {
    early,
    s31: s31.credits,
    s32: isFull ? s32.credits : 0,
    remaining,
    wholeYear: isOldValue ? goal.thirdYearCredits : null,
    missing: isOldValue ? [] : [...(s31.missing ? (['3-1'] as const) : []), ...(isFull && s32.missing ? (['3-2'] as const) : [])],
    best: all === 0 ? null : (points + remaining) / all,
    result: goal.target === null ? null : requiredAverage({ credits, points, remaining, target: goal.target }),
  }
}
