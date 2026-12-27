import { solveGoal, strictTarget, type Solved } from '../goal'
import type { AppData } from '../types'

export interface CutGoal {
  /** 목표로 보낼 5등급 평균 */
  target: number
  solved: Solved
}

/** 5등급 컷에 맞추려면 앞으로 받아야 하는 평균. 전 과목 평균으로 계산한다 */
export function cutToGoal(five: { low: number; high: number } | null, { courses, goal, extra }: Pick<AppData, 'courses' | 'goal' | 'extra'>): CutGoal | null {
  if (five === null) return null
  const target = strictTarget(five)
  return { target, solved: solveGoal(courses, { ...goal, target }, extra.goal) }
}
