import { describe, expect, test } from 'vitest'
import { createExamPlan, finalScores } from './finalScore'
import type { ExamPlan } from './types'

/** 중간고사(30%) 82/100, 수행평가(40%) 36/40, 기말고사 30% */
const plan: ExamPlan = {
  parts: [
    { name: '중간고사', weight: 30, max: 100, score: 82 },
    { name: '수행평가', weight: 40, max: 40, score: 36 },
  ],
  final: { weight: 30, max: 100 },
  cuts: [90, 80, 70, 60],
}
const rows = (p: ExamPlan) => {
  const result = finalScores(p)
  if (result.kind !== 'ok') throw new Error(result.kind)
  return result.rows
}

test('성취도마다 기말에서 필요한 점수를 올림해서 구한다', () => {
  const result = finalScores(plan)
  expect(result).toMatchObject({ kind: 'ok', secured: expect.closeTo(60.6, 9) })
  // 98.0은 소수 오차로 98.1이 되지 않고, 31.33…은 모자라지 않게 31.4가 된다
  expect(rows(plan)).toEqual([
    { grade: 'A', kind: 'need', score: 98 },
    { grade: 'B', kind: 'need', score: 64.7 },
    { grade: 'C', kind: 'need', score: 31.4 },
    { grade: 'D', kind: 'secured' },
  ])
})

test('올림한 점수를 받으면 실제로 기준을 넘고, 0.1점 낮으면 넘지 못한다', () => {
  for (let score = 0; score <= 100; score++) {
    const p: ExamPlan = { ...plan, parts: [{ ...plan.parts[0], score }, plan.parts[1]] }
    const total = (final: number) => (score * 30) / 100 + 36 + (final * 30) / 100
    rows(p).forEach((row, i) => {
      if (row.kind !== 'need') return
      expect(total(row.score)).toBeGreaterThanOrEqual(plan.cuts[i] - 1e-9)
      expect(total(row.score - 0.1)).toBeLessThan(plan.cuts[i])
    })
  }
})

test('비율 합이 100%가 아니면 답 대신 얼마나 비거나 넘쳤는지 알려준다', () => {
  expect(finalScores({ ...plan, final: { weight: 20, max: 100 } })).toEqual({ kind: 'weights', gap: 10 })
  expect(finalScores({ ...plan, final: { weight: 45, max: 100 } })).toEqual({ kind: 'weights', gap: -15 })
  const thirds = [33.3, 33.3].map(weight => ({ name: '', weight, max: 100, score: 100 }))
  expect(finalScores({ ...plan, parts: thirds, final: { weight: 33.4, max: 100 } }).kind).toBe('ok')
})

test('만점이어도 모자라면 최종 점수를 알려준다', () => {
  const low: ExamPlan = { ...plan, parts: [{ ...plan.parts[0], score: 20 }, plan.parts[1]] }
  expect(rows(low)[0]).toEqual({ grade: 'A', kind: 'over', best: expect.closeTo(72, 9) })
})

test('기말 만점이 100점이 아니면 그 만점으로 바꿔 알려준다', () => {
  expect(rows({ ...plan, final: { weight: 30, max: 50 } })[0]).toEqual({ grade: 'A', kind: 'need', score: 49 })
})

describe('숫자를 낼 수 없는 입력', () => {
  const withPart = (patch: Partial<ExamPlan['parts'][number]>): ExamPlan => ({ ...plan, parts: [{ ...plan.parts[0], ...patch }, plan.parts[1]] })
  test.each<[string, ExamPlan, string]>([
    ['받은 점수가 빔', withPart({ score: null }), 'blank'],
    ['비율이 빔', withPart({ weight: null }), 'blank'],
    ['만점이 빔', withPart({ max: null }), 'blank'],
    ['만점 0', withPart({ max: 0 }), 'blank'],
    ['기말 만점 0', { ...plan, final: { weight: 30, max: 0 } }, 'blank'],
    ['기말 비율이 빔', { ...plan, final: { weight: null, max: 100 } }, 'blank'],
    ['만점보다 큰 점수', withPart({ score: 101 }), 'tooHigh'],
  ])('%s', (_name, p, kind) => {
    expect(finalScores(p).kind).toBe(kind)
  })

  test('기말 비율이 0이면 이미 정해진 결과만 말한다', () => {
    const fixed: ExamPlan = { ...plan, parts: [{ ...plan.parts[0], weight: 60 }, plan.parts[1]], final: { weight: 0, max: 100 } }
    expect(rows(fixed).map(r => r.kind)).toEqual(['over', 'secured', 'secured', 'secured'])
  })
})

test('처음 값은 비율 합이 100%이고 점수만 비어 있다', () => {
  expect(finalScores(createExamPlan()).kind).toBe('blank')
  expect(createExamPlan().cuts).toEqual([90, 80, 70, 60])
})
