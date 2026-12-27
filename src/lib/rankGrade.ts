import type { Course, Grade5 } from './types'

/** 등급별 누적 비율(정수 퍼센트) */
export const CUTS5 = [10, 34, 66, 90, 100] as const
export const CUTS9 = [4, 11, 23, 40, 60, 77, 89, 96, 100] as const

const isCount = (n: number) => Number.isInteger(n) && n >= 1

/** "12"나 학교가 쓰는 "12(3)" 표기를 읽는다. 괄호 안은 나를 포함한 동점자 수다 */
export function parseRank(text: string): { rank: number; tieCount: number | null } | null {
  const match = /^\s*(\d+)\s*(?:\(\s*(\d+)\s*\))?\s*$/.exec(text)
  if (!match) return null
  const rank = Number(match[1])
  const tieCount = match[2] === undefined ? null : Number(match[2])
  return isCount(rank) && (tieCount === null || isCount(tieCount)) ? { rank, tieCount } : null
}

/** 등급이 아직 비었고 석차로 구할 수 있을 때만 채울 등급. 직접 고른 등급은 바꾸지 않는다 */
export function gradeToFill({ grade, rank, tieCount, headcount }: Course): Grade5 | null {
  if (grade !== null || rank === null || headcount === null) return null
  return gradeFromRank({ rank, tieCount, headcount }, CUTS5) as Grade5 | null
}

/** 등급마다 마지막 등수. 수강자 수가 잘못됐으면 null */
export function rankTable(headcount: number, cuts: readonly number[] = CUTS5): number[] | null {
  return isCount(headcount) ? cuts.map(cut => Math.round((headcount * cut) / 100)) : null
}

/** 석차로 등급을 구한다. 입력이 잘못됐으면 null */
export function gradeFromRank(
  { rank, tieCount, headcount }: { rank: number; tieCount: number | null; headcount: number },
  cuts: readonly number[],
): number | null {
  const ties = tieCount ?? 1
  const last = rank + ties - 1
  if (![rank, ties, headcount].every(isCount) || last > headcount) return null

  const gradeAt = (position: number) => (rankTable(headcount, cuts) ?? []).findIndex(end => position <= end) + 1
  const best = gradeAt(rank)
  if (best === gradeAt(last)) return best

  // 동점자가 경계에 걸치면 중간석차의 백분율로 정한다. 소수 오차가 없게 정수로 비교한다.
  return cuts.findIndex(cut => (2 * rank + ties - 1) * 50 <= cut * headcount) + 1
}

/** 윗 등급의 마지막 등수까지 몇 명인지. 이미 1등급이거나 등수는 안쪽인데 동점자 때문에 밀렸으면 null */
export function toNextGrade(input: { rank: number; tieCount: number | null; headcount: number }): number | null {
  const grade = gradeFromRank(input, CUTS5)
  const table = rankTable(input.headcount)
  if (grade === null || grade === 1 || table === null) return null
  const ahead = input.rank - table[grade - 2]
  return ahead > 0 ? ahead : null
}

export function rankStatus({ rank, tieCount, headcount }: Course): 'empty' | 'incomplete' | 'invalid' | 'ok' {
  if (rank === null && tieCount === null && headcount === null) return 'empty'
  if (rank === null || headcount === null) return 'incomplete'
  return gradeFromRank({ rank, tieCount, headcount }, CUTS5) === null ? 'invalid' : 'ok'
}
