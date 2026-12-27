import { isGraded } from './average'
import { SEMESTERS, type Course, type SemesterId } from './types'

/** 처음 열 학기. 마지막에 보던 학기, 아직 등급을 넣지 않은 첫 학기, 성적이 있는 마지막 학기 순서로 고른다 */
export function startSemester(courses: Course[], saved: SemesterId | null): SemesterId {
  const has = (test: (c: Course) => boolean) => (s: SemesterId) => courses.some(c => c.semester === s && test(c))
  return saved ?? SEMESTERS.find(has(c => c.grade === null)) ?? SEMESTERS.findLast(has(isGraded)) ?? SEMESTERS[0]
}

/** 과목을 복사해 올 학기. 이름 있는 과목이 있는 바로 앞 학기다 */
export function previousSemester(courses: Course[], to: SemesterId): SemesterId | null {
  const before = SEMESTERS.slice(0, SEMESTERS.indexOf(to))
  return before.findLast(s => courses.some(c => c.semester === s && c.name.trim() !== '')) ?? null
}

/** 기말 필요 점수를 처음 열 과목. 보던 학기의 등급 없는 과목이 먼저다 */
export function examCourse(courses: Course[], semester: SemesterId): Course | undefined {
  const isBlank = (c: Course) => c.grade === null
  return courses.find(c => c.semester === semester && isBlank(c)) ?? courses.find(isBlank) ?? courses.find(c => c.semester === semester) ?? courses[0]
}
