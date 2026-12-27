import type { ExamPlan } from './types'

const EPSILON = 1e-9
const GRADES = ['A', 'B', 'C', 'D'] as const

export const createExamPlan = (): ExamPlan => ({
  parts: [
    { name: '중간고사', weight: 30, max: 100, score: null },
    { name: '수행평가', weight: 40, max: 100, score: null },
  ],
  final: { weight: 30, max: 100 },
  cuts: [90, 80, 70, 60],
})

export type FinalRow = { grade: (typeof GRADES)[number] } & (
  | { kind: 'secured' }
  | { kind: 'need'; score: number }
  /** 만점을 받아도 모자란다. best는 그때의 최종 점수 */
  | { kind: 'over'; best: number }
)

export type FinalResult =
  /** 빈칸이 있거나 만점이 0이다 */
  | { kind: 'blank' }
  | { kind: 'tooHigh' }
  /** 비율 합이 100%가 아니다. 양수면 빈 만큼, 음수면 넘친 만큼 */
  | { kind: 'weights'; gap: number }
  | { kind: 'ok'; secured: number; rows: FinalRow[] }

/** 소수 첫째 자리로 올린다. 98이 소수 오차로 98.1이 되지 않게 아주 작은 여유를 둔다 */
const ceilTenth = (n: number) => Math.ceil(n * 10 - 1e-6) / 10

export function finalScores({ parts, final, cuts }: ExamPlan): FinalResult {
  if (final.weight === null || !final.max || parts.some(p => p.weight === null || p.score === null || !p.max)) return { kind: 'blank' }
  if (parts.some(p => p.score! > p.max!)) return { kind: 'tooHigh' }
  const gap = Math.round((100 - parts.reduce((sum, p) => sum + p.weight!, final.weight)) * 100) / 100
  if (gap !== 0) return { kind: 'weights', gap }

  const { weight, max } = final
  const secured = parts.reduce((sum, p) => sum + (p.weight! * p.score!) / p.max!, 0)
  return {
    kind: 'ok',
    secured,
    rows: GRADES.map((grade, i): FinalRow => {
      const lacking = cuts[i] - secured
      if (lacking <= EPSILON) return { grade, kind: 'secured' }
      if (lacking > weight + EPSILON) return { grade, kind: 'over', best: secured + weight }
      return { grade, kind: 'need', score: Math.min(max, ceilTenth((lacking / weight) * max)) }
    }),
  }
}
