import { describe, expect, test } from 'vitest'
import { earlyRemaining, goalTarget, requiredAverage, solveGoal, thirdYearRemaining } from './goal'
import { makeCourse } from './testCourse'
import type { GoalPlan, GradeValue } from './types'

const y3 = (credits: number, grade: GradeValue) => makeCourse({ semester: '3-1', credits, grade })

describe('3학년 남은 학점', () => {
  test('예상 학점에서 등급을 입력한 학점을 뺀다', () => {
    expect(thirdYearRemaining([y3(28, 2)], 56)).toEqual({ credits: 28, missing: false })
    expect(thirdYearRemaining([y3(28, null)], 56)).toEqual({ credits: 56, missing: false })
  })

  test('예상이 비어 있으면 표의 미입력 학점을 쓴다', () => {
    expect(thirdYearRemaining([y3(28, null)], null)).toEqual({ credits: 28, missing: false })
    expect(thirdYearRemaining([y3(28, 2)], null)).toEqual({ credits: 0, missing: false })
  })

  test('표의 합이 예상보다 크면 표를 따른다', () => {
    expect(thirdYearRemaining([y3(28, null)], 20).credits).toBe(28)
  })

  test('등급 없음은 학점 합에서 뺀다', () => {
    expect(thirdYearRemaining([y3(28, 2), y3(2, 'none')], 56).credits).toBe(28)
    expect(thirdYearRemaining([y3(28, 2), y3(2, 'none')], 20).credits).toBe(0)
  })

  test('3학년 학점이 전혀 없으면 빠진 계산으로 알린다', () => {
    expect(thirdYearRemaining([], null)).toEqual({ credits: 0, missing: true })
    expect(thirdYearRemaining([y3(2, 'none')], null)).toEqual({ credits: 0, missing: true })
  })
})

describe('목표 평균의 등급제', () => {
  const plan: GoalPlan = { until: '3-1', credits31: null, credits32: null, scale: '5', target9: 1.89 }
  const goal = { target: 1.5, thirdYearCredits: null }

  test('5등급제면 적은 값을 그대로 쓴다', () => {
    expect(goalTarget(goal, plan)).toEqual({ target: 1.5, five: null, outOfTable: false })
  })

  test('9등급제면 두 자료로 바꾸고 더 엄격한 값으로 계산한다. 5등급 목표는 그대로 남는다', () => {
    expect(goalTarget(goal, { ...plan, scale: '9' })).toEqual({
      target: 1.27,
      five: { low: expect.closeTo(1.274, 3), high: expect.closeTo(1.328, 3) },
      outOfTable: false,
    })
  })

  test('비었거나 두 자료에 없는 9등급이면 계산하지 않는다', () => {
    expect(goalTarget(goal, { ...plan, scale: '9', target9: null })).toEqual({ target: null, five: null, outOfTable: false })
    expect(goalTarget(goal, { ...plan, scale: '9', target9: 1.12 })).toEqual({ target: null, five: null, outOfTable: true })
  })
})

describe('필요 평균', () => {
  const base = { credits: 50, points: 80, remaining: 25 }

  test('남은 학점에서 필요한 평균을 구한다', () => {
    expect(requiredAverage({ ...base, target: 1.5 })).toEqual({ kind: 'ok', value: expect.closeTo(1.3, 9) })
  })

  test('정확히 1이나 5면 가능한 값이다', () => {
    expect(requiredAverage({ ...base, target: 1.4 }).kind).toBe('ok')
    expect(requiredAverage({ ...base, target: 205 / 75 }).kind).toBe('ok')
  })

  test('범위를 벗어나면 달성 불가 또는 이미 확보다', () => {
    expect(requiredAverage({ ...base, target: 1.3 }).kind).toBe('impossible')
    expect(requiredAverage({ ...base, target: 3 }).kind).toBe('secured')
  })

  test('남은 학점이 없으면 계산하지 않는다', () => {
    expect(requiredAverage({ ...base, remaining: 0, target: 1.5 })).toEqual({ kind: 'noRemaining' })
  })
})

describe('목표 역산', () => {
  const plan = (patch: Partial<GoalPlan> = {}): GoalPlan => ({ until: '3-1', credits31: null, credits32: null, scale: '5', target9: null, ...patch })
  const goal = (target: number | null, thirdYearCredits: number | null = null) => ({ target, thirdYearCredits })
  /** 80학점에 등급×학점의 합 154, 1·2학년에 남은 28학점 */
  const courses = [
    makeCourse({ semester: '1-1', credits: 6, grade: 1 }),
    makeCourse({ semester: '1-2', credits: 74, grade: 2 }),
    makeCourse({ semester: '2-2', credits: 28, grade: null }),
  ]

  test('수시는 3-1까지다. 못 이룰 목표면 가장 좋은 평균을 알려준다', () => {
    const solved = solveGoal(courses, goal(1.5), plan({ credits31: 25 }))
    expect(solved).toMatchObject({ early: 28, s31: 25, s32: 0, remaining: 53, missing: [] })
    expect(solved.result?.kind).toBe('impossible')
    expect(solved.best).toBeCloseTo(207 / 133, 9)
  })

  test('3-2까지면 두 학기의 예상 학점을 모두 쓴다', () => {
    const solved = solveGoal(courses, goal(1.5), plan({ until: '3-2', credits31: 25, credits32: 25 }))
    expect(solved).toMatchObject({ s31: 25, s32: 25, remaining: 78, missing: [] })
    expect(solved.result).toEqual({ kind: 'ok', value: expect.closeTo(83 / 78, 9) })
  })

  test('수시에는 3-2에서 받은 등급도 남은 학점도 넣지 않는다', () => {
    const more = [...courses, y3(25, null), makeCourse({ semester: '3-2', credits: 20, grade: 5 }), makeCourse({ semester: '3-2', credits: 5 })]
    const early = solveGoal(more, goal(1.5), plan({ credits32: 25 }))
    expect(early).toMatchObject({ s31: 25, s32: 0, remaining: 53 })
    expect(early.best).toBeCloseTo(207 / 133, 9)
    expect(solveGoal(more, goal(1.5), plan({ until: '3-2' }))).toMatchObject({ s31: 25, s32: 5, remaining: 58 })
  })

  test('예전에 적은 3학년 전체 학점은 3-2까지일 때만, 새 칸이 모두 비었을 때만 쓴다', () => {
    const old = goal(1.5, 50)
    expect(solveGoal(courses, old, plan({ until: '3-2' }))).toMatchObject({ remaining: 78, wholeYear: 50, missing: [] })
    expect(solveGoal(courses, old, plan())).toMatchObject({ remaining: 28, wholeYear: null, missing: ['3-1'] })
    expect(solveGoal(courses, old, plan({ until: '3-2', credits31: 25 }))).toMatchObject({ remaining: 53, wholeYear: null, missing: ['3-2'] })
  })

  test('마지막 학기의 학점을 모르면 빠진 학기를 알려준다', () => {
    expect(solveGoal([], goal(null), plan())).toMatchObject({ remaining: 0, missing: ['3-1'], best: null, result: null })
    expect(solveGoal([y3(25, 2)], goal(1.5), plan())).toMatchObject({ remaining: 0, missing: [] })
    expect(solveGoal([y3(25, 2)], goal(1.5), plan({ until: '3-2' })).missing).toEqual(['3-2'])
    expect(solveGoal([], goal(1.5), plan({ credits31: 0 })).missing).toEqual([])
  })

  test('3-2까지인데 3-1을 모르면 그것도 알려준다', () => {
    expect(solveGoal(courses, goal(1.5, 50), plan({ until: '3-2', credits32: 25 }))).toMatchObject({ s31: 0, s32: 25, wholeYear: null, missing: ['3-1'] })
    expect(solveGoal(courses, goal(1.5), plan({ until: '3-2' })).missing).toEqual(['3-1', '3-2'])
  })

  test('미입력 4학점 과목에 등급을 넣으면 남은 학점이 4 줄어든다', () => {
    const target = makeCourse({ id: 'x', semester: '2-1', credits: 4, grade: null })
    const others = [makeCourse({ semester: '1-1', credits: 4, grade: 1 }), makeCourse({ semester: '2-2', credits: 3, grade: null })]
    const before = solveGoal([target, ...others], goal(1.5), plan()).early
    const after = solveGoal([{ ...target, grade: 2 }, ...others], goal(1.5), plan()).early
    expect(before).toBe(7)
    expect(before - after).toBe(4)
  })

  test('1·2학년 남은 학점에 등급 없음과 3학년은 넣지 않는다', () => {
    expect(earlyRemaining([makeCourse({ credits: 4 }), makeCourse({ credits: 1, grade: 'none' }), y3(28, null)])).toBe(4)
  })
})
