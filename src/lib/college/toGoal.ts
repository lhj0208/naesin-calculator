import { solveGoal, type Solved } from '../goal'
import { fiveByNine } from '../nineGrade'
import type { AppData } from '../types'

export interface CutGoal {
  /** 컷에 해당하는 5등급 평균의 범위 */
  five: { low: number; high: number }
  /** 목표로 보낼 값. 두 자료 중 더 엄격한 쪽을 둘째 자리로 반올림한다 */
  target: number
  solved: Solved
}

/** 9등급제 컷에 맞추려면 앞으로 받아야 하는 평균. 전 과목 평균으로 계산한다 */
export function cutToGoal(cut70: number | null, { courses, goal, extra }: Pick<AppData, 'courses' | 'goal' | 'extra'>): CutGoal | null {
  const five = cut70 === null ? null : fiveByNine(cut70)
  if (five === null) return null
  const target = Math.round(five.low * 100) / 100
  return { five, target, solved: solveGoal(courses, { ...goal, target }, extra.goal) }
}
