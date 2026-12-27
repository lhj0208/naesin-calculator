import { isGraded, totals } from './average'
import { formatAverage } from './format'
import type { Course } from './types'

/** 평균이 어떻게 나왔는지. 등급을 넣은 과목이 없으면 null */
export function explainAverage(courses: Course[]) {
  const { credits, points } = totals(courses)
  if (credits === 0) return null
  const value = points / credits
  return {
    points,
    credits,
    exact: Number(value.toFixed(4)) === value ? String(value) : `${value.toFixed(4)}…`,
    rounded: formatAverage(value),
    used: courses.filter(isGraded).length,
    none: courses.filter(c => c.grade === 'none').length,
    blank: courses.filter(c => c.grade === null).length,
    /** 4학점 과목이 한 등급 오르면 평균이 좋아지는 폭 */
    step: formatAverage(4 / credits),
  }
}
