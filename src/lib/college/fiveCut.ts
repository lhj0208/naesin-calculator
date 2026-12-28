import { strictTarget } from '../goal'
import { formatRange } from '../format'
import { fiveByNine } from '../nineGrade'
import type { AppData, GoalScale } from '../types'
import { buildList, type Item } from './list'
import { rangeOf, rangeText } from './ranges'
import { viewItem } from './view'

export interface FiveCut {
  low: number
  high: number
  /** 내가 넣은 값, 받은 표의 대학 전체 범위, 9등급 컷을 환산한 범위 */
  from: 'mine' | 'table' | 'converted'
}

/** 5등급제 컷(예측). 5등급제의 실제 입결은 2028학년도 입시가 끝나야 나온다 */
export function fiveCutOf(
  { id, universityId, type }: Pick<Item, 'id' | 'universityId' | 'type'>,
  cut9: number | null,
  cuts5: Record<string, number>,
): FiveCut | null {
  if (Object.hasOwn(cuts5, id)) return { low: cuts5[id], high: cuts5[id], from: 'mine' }
  // 받은 표는 교과전형의 범위다
  const range = type === '교과' ? rangeOf(universityId) : undefined
  if (range) return { low: range.low, high: range.high, from: 'table' }
  const five = cut9 === null ? null : fiveByNine(cut9)
  return five && { ...five, from: 'converted' }
}

export const fiveCutText = (five: FiveCut): string => (five.from === 'table' ? rangeText(five) : formatRange(five))

export interface GoalChoice {
  id: string
  name: string
  isStarred: boolean
  /** 고른 등급제의 컷 */
  value: number
}

/** 목표 평균에 넣을 수 있는 내 대학의 컷. 관심 전형이 먼저다 */
export function goalChoices(data: AppData, scale: GoalScale): GoalChoice[] {
  const { starred, groups } = buildList(data.college, '전체')
  const stars = new Set(starred.map(item => item.id))
  const rest = groups.flatMap(g => g.items).filter(item => !stars.has(item.id))
  return [...starred, ...rest].flatMap((item): GoalChoice[] => {
    const { cut, five, shortUniversity, title } = viewItem(item, data)
    const nine = cut.value !== null && fiveByNine(cut.value) ? cut.value : null
    const value = scale === '9' ? nine : five && strictTarget(five)
    return value === null ? [] : [{ id: item.id, name: `${shortUniversity} ${title}`, isStarred: stars.has(item.id), value }]
  })
}
