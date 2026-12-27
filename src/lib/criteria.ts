import { average } from './average'
import type { Course, CourseExtra, Criterion } from './types'

/** 비교용으로 뺀 과목을 덜어 낸 목록 */
export const included = (courses: Course[], extras: Record<string, CourseExtra>): Course[] => courses.filter(c => !extras[c.id]?.excluded)

/** missingYears는 비율이 있는데 성적이 없어 빼고 계산한 학년이다 */
export function criterionAverage(courses: Course[], { groups, weights }: Criterion): { value: number | null; missingYears: number[] } {
  const chosen = groups ? courses.filter(c => groups.includes(c.group)) : courses
  if (weights === null) return { value: average(chosen), missingYears: [] }
  const years = weights
    .map((weight, i) => ({ year: i + 1, weight, value: average(chosen.filter(c => c.semester.startsWith(String(i + 1)))) }))
    .filter(y => y.weight > 0)
  let sum = 0
  let total = 0
  for (const { weight, value } of years) {
    if (value === null) continue
    sum += weight * value
    total += weight
  }
  return { value: total === 0 ? null : sum / total, missingYears: years.filter(y => y.value === null).map(y => y.year) }
}
