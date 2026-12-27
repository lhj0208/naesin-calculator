import type { Achievement, CourseExtra, CourseKind, SubjectGroup } from './types'

export const EMPTY_COURSE_EXTRA: CourseExtra = { kind: null, achievement: null, excluded: false }

interface Inferred {
  kind: CourseKind
  group: SubjectGroup
}

/** 띄어쓰기만 다른 이름을 같은 과목으로 본다 */
export const compact = (name: string) => name.replace(/\s/g, '')

/** 석차등급이 나오지 않는 사회·과학 융합선택 9과목 */
const UNGRADED = new Map<string, Inferred>(
  (
    [
      ['여행지리', '사회'],
      ['역사로 탐구하는 현대 세계', '사회'],
      ['사회문제 탐구', '사회'],
      ['금융과 경제생활', '사회'],
      ['윤리문제 탐구', '사회'],
      ['기후변화와 지속가능한 세계', '사회'],
      ['과학의 역사와 문화', '과학'],
      ['기후변화와 환경생태', '과학'],
      ['융합과학 탐구', '과학'],
    ] as const
  ).map(([name, group]) => [compact(name), { kind: '융합', group }]),
)

const isExperiment = (name: string) => /^과학탐구실험\d?$/.test(compact(name))

/** 이름만으로 석차등급이 없다고 확실히 말할 수 있는 과목의 종류와 교과군. 나머지는 null */
export function inferCourse(name: string): Inferred | null {
  return isExperiment(name) ? { kind: '공통', group: '과학' } : (UNGRADED.get(compact(name)) ?? null)
}

export function achievementsFor(name: string, kind: CourseKind | null): Achievement[] {
  if (kind === '교양') return ['P']
  if (kind === '체육·예술' || isExperiment(name)) return ['A', 'B', 'C']
  return ['A', 'B', 'C', 'D', 'E']
}
