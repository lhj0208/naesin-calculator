import { createDefaultData } from './defaults'
import type { AppData, Grade5 } from './types'

/** 1-1, 1-2, 2-1 기본 과목에 차례로 넣는 가상 등급. 등급 없음 과목은 건너뛴다 */
const GRADES: Record<string, Grade5[]> = {
  '1-1': [2, 3, 1, 2, 3, 1, 2],
  '1-2': [2, 2, 1, 2, 3, 2, 2],
  '2-1': [2, 2, 1, 2, 1, 2, 3],
}

/** 처음 온 사람이 둘러보는 가상 성적. 저장하지 않는다 */
export function createSampleData(): AppData {
  const data = createDefaultData()
  const left = structuredClone(GRADES)
  return {
    ...data,
    courses: data.courses.map(c => (c.grade === null ? { ...c, grade: left[c.semester]?.shift() ?? null } : c)),
    goal: { ...data.goal, target: 1.7 },
    college: {
      ...data.college,
      list: ['konkuk', 'khu', 'sogang'].map(universityId => ({ universityId, custom: [] })),
      starred: ['konkuk-1', 'sogang-1'],
    },
    extra: { ...data.extra, goal: { ...data.extra.goal, credits31: 25 } },
  }
}
