import { isGraded, totals } from '../average'
import { formatAverage, formatRange } from '../format'
import { nineByRank, positionNine, type Nine, type Position } from '../nineGrade'
import { rankStatus } from '../rankGrade'
import type { Basis, College, Course } from '../types'

/**
 * 자동이면 등급이 있는 과목 학점의 80% 이상에 석차가 있을 때만 석차, 모자라면 평균. 모든 전형에 같은 기준을 쓴다.
 * 석차는 학생부에 없어 일부 과목만 아는 사람이 있고, 몇 과목의 석차만으로 환산하면 나머지 과목이 빠진다.
 */
export function resolveBasis(courses: Course[], setting: College['basis']): Basis {
  if (setting !== 'auto') return setting
  const ranked = totals(courses.filter(c => rankStatus(c) === 'ok')).credits
  return ranked > 0 && ranked * 5 >= totals(courses).credits * 4 ? 'rank' : 'average'
}

/** 석차를 넣었는데도 자동이 평균 기준을 고른 이유 */
export function rankNote(courses: Course[], setting: College['basis']): string | null {
  const { used } = nineByRank(courses)
  if (setting !== 'auto' || used === 0 || resolveBasis(courses, setting) === 'rank') return null
  return `석차가 ${used}/${courses.filter(isGraded).length}과목뿐이라 평균 기준으로 보여 줘요`
}

export interface OverallNine {
  nine: Nine | Position | null
  /** 계산에 쓴 과목 수와 등급이 있는 과목 수 */
  used: number
  total: number
}

/** 환산값 옆에 붙이는 기준. 석차 기준이면 계산에 쓴 과목 수를 함께 알린다 */
export const basisText = (basis: Basis, { used, total }: OverallNine): string =>
  basis === 'rank' ? `석차 ${used}/${total}과목` : '평균 기준'

/** 지금 위치를 적는 말. 전 과목 1등급은 표의 맨 끝 묶음이라 "이내"라고 적는다 */
export function nineText({ nine }: OverallNine): string {
  if (nine === null) return '–'
  if (!('isTop' in nine)) return formatRange(nine)
  return nine.isTop ? `${formatAverage(nine.high)} 이내` : `약 ${formatRange(nine)}`
}

export function overallNine(courses: Course[], basis: Basis): OverallNine {
  const total = courses.filter(isGraded).length
  if (basis === 'rank') {
    const { average: value, used } = nineByRank(courses)
    return { nine: value === null ? null : { low: value, high: value }, used, total }
  }
  return { nine: positionNine(courses), used: total, total }
}
