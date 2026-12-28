import rangesJson from '../../data/gradeRanges.json'
import { findUniversity } from './data'

/** 대학 하나의 교과전형 5등급 범위(예측). low가 더 높은 성적이다 */
export interface GradeRange {
  universityId: string
  /** 화면에 적을 이름. 캠퍼스가 따로 있으면 괄호에 적는다 */
  name: string
  low: number
  high: number
}

export interface RangeData {
  academicYear: number
  source: string
  basis: string
  checkedAt: string
  items: GradeRange[]
}

export const ranges: RangeData = rangesJson

/** 잘못 옮긴 값과 빠진 출처를 찾는다 */
export function findRangeProblems({ items, source, basis, checkedAt, academicYear }: RangeData): string[] {
  const problems: string[] = []
  if (!source || !basis || !academicYear) problems.push('출처나 기준이 없음')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkedAt)) problems.push('확인일이 없음')
  const names = new Set<string>()
  for (const { universityId, name, low, high } of items) {
    if (!(low >= 1 && low <= high && high <= 5)) problems.push(`${name}: 범위가 잘못됨`)
    if (!findUniversity(universityId)) problems.push(`${name}: 모르는 대학`)
    if (names.has(name)) problems.push(`${name}: 두 번 있음`)
    names.add(name)
  }
  return problems
}

/** 둘째 자리까지 적고, 2.215처럼 셋째 자리가 있는 값은 그대로 적는다 */
const gradeText = (n: number): string => n.toFixed(3).replace(/0$/, '')

/** 1.16~1.43. 한 등급뿐이면 숫자 하나만 쓴다 */
export const rangeText = ({ low, high }: Pick<GradeRange, 'low' | 'high'>): string =>
  low === high ? gradeText(low) : `${gradeText(low)}~${gradeText(high)}`

/** 이만큼만 더 올리면 닿는 곳을 따로 보여준다 */
export const NEAR = 0.15

const hundredths = (n: number) => Math.round(n * 100 + 1e-6)

export interface RangeGroups {
  inside: GradeRange[]
  near: GradeRange[]
  higher: GradeRange[]
  lower: GradeRange[]
}

/** 화면에 보이는 둘째 자리 평균으로 나눈다. 끝값도 범위 안이다 */
export function groupRanges(avg: number): RangeGroups {
  const mine = hundredths(avg)
  const groups: RangeGroups = { inside: [], near: [], higher: [], lower: [] }
  for (const item of ranges.items) {
    const [low, high] = [hundredths(item.low), hundredths(item.high)]
    if (mine < low) groups.lower.push(item)
    else if (mine <= high) groups.inside.push(item)
    else groups[mine - high <= hundredths(NEAR) ? 'near' : 'higher'].push(item)
  }
  const byHigh = (a: GradeRange, b: GradeRange) => b.high - a.high
  groups.near.sort(byHigh)
  groups.higher.sort(byHigh)
  return groups
}

/** 그림의 양 끝. 모든 막대와 내 평균이 들어가게 0.5등급씩 넓힌다 */
export function axisFor(avg: number | null): { min: number; max: number; percent(value: number): number } {
  const min = 1
  const max = Math.ceil(Math.max(avg ?? 0, ...ranges.items.map(i => i.high)) * 2) / 2
  return { min, max, percent: value => ((value - min) / (max - min)) * 100 }
}

/** 대학 전체의 범위. 같은 대학에 캠퍼스 줄이 따로 있으면(단국대 천안) 이름에 캠퍼스가 없는 줄을 쓴다 */
export const rangeOf = (universityId: string): GradeRange | undefined => {
  const found = ranges.items.filter(i => i.universityId === universityId)
  return found.find(i => !i.name.includes('(')) ?? found[0]
}

/** 엑셀에서 바로 열리는 CSV. 맨 앞의 표시가 있어야 한글이 깨지지 않는다 */
export const rangesCsv = (): string =>
  ['\uFEFF대학,5등급 범위,시작,끝', ...ranges.items.map(i => [i.name, rangeText(i), gradeText(i.low), gradeText(i.high)].join()), ''].join('\r\n')
