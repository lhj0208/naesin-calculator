import { expect, test } from 'vitest'
import { reducer } from '../state'
import { average } from './average'
import { createDefaultData } from './defaults'
import { createExamPlan } from './finalScore'
import { decodeTransfer, encodeTransfer, transferIn } from './transfer'
import { makeCourse } from './testCourse'
import { SEMESTERS, type AppData, type Grade5 } from './types'

/** 여섯 학기 45과목을 석차까지 채운 가상 데이터 */
const full: AppData = {
  ...createDefaultData(),
  courses: Array.from({ length: 45 }, (_, i) =>
    makeCourse({
      id: `0b1c2d3e-0000-4000-8000-${String(i).padStart(12, '0')}`,
      semester: SEMESTERS[Math.floor(i / 8)],
      name: ['공통국어1', '공통영어1', '대수', '확률과 통계', '물리학', '화학', '한문', '세계사'][i % 8],
      group: (['국어', '영어', '수학', '수학', '과학', '과학', '기타', '사회'] as const)[i % 8],
      grade: ((i % 5) + 1) as Grade5,
      rank: 10 + i * 3,
      headcount: 178,
    }),
  ),
}

const roundTrip = async (data: AppData) => {
  const result = await decodeTransfer(await encodeTransfer(data))
  if (!result.ok) throw new Error(result.reason)
  return result.data
}

test('45과목이 링크 하나에 들어가고, id를 뺀 모든 값이 그대로 옮겨진다', async () => {
  const text = await encodeTransfer(full)
  expect(text).toMatch(/^[\w-]+$/)
  expect(text.length).toBeLessThan(1200)
  const moved = await roundTrip(full)
  expect(moved.courses.map(c => ({ ...c, id: '' }))).toEqual(full.courses.map(c => ({ ...c, id: '' })))
  expect(average(moved.courses)).toBe(average(full.courses))
})

test('예측, 목표, 성취도, 기말 계산, 대학 목록과 별이 같은 과목과 전형에 이어진다', async () => {
  const [a, b] = full.courses.map(c => c.id)
  const custom = '11111111-2222-4333-8444-555555555555'
  const data = (
    [
      { type: 'setOverride', scenario: 'A', id: b, grade: 1 },
      { type: 'setGoal', patch: { target: 1.5, thirdYearCredits: 50 } },
      { type: 'setGoalPlan', patch: { until: '3-2', credits31: 25 } },
      { type: 'setCourseExtra', id: b, patch: { kind: '일반', achievement: 'B', excluded: true } },
      { type: 'setExamPlan', id: a, plan: createExamPlan() },
      { type: 'saveCriterion', criterion: { id: 'k', name: '가상', groups: ['국어'], weights: [20, 40, 40] } },
      { type: 'addUniversity', universityId: 'ajou' },
      { type: 'addCustomTrack', universityId: 'ajou', id: custom },
      { type: 'toggleStar', id: custom },
      { type: 'setCut5', id: custom, cut: 2.1 },
      { type: 'setCut5', id: 'sogang-1', cut: 1.1 },
      { type: 'setExam', area: '수학', grade: 2 },
      { type: 'setBasis', basis: 'rank' },
    ] as Parameters<typeof reducer>[1][]
  ).reduce(reducer, full)
  const moved = await roundTrip(data)
  const [a2, b2] = moved.courses.map(c => c.id)
  expect(moved.scenarios).toEqual({ A: { [b2]: 1 }, B: {} })
  expect(moved.goal).toEqual(data.goal)
  expect(moved.college.exam).toEqual(data.college.exam)
  expect(moved.college.basis).toBe('rank')
  const track = moved.college.list[0].custom[0]
  expect({ ...track, id: custom }).toEqual(data.college.list[0].custom[0])
  expect(moved.college.starred).toEqual([track.id])
  expect(moved.extra).toEqual({
    ...data.extra,
    courses: { [b2]: data.extra.courses[b] },
    exams: { [a2]: createExamPlan() },
    cuts5: { [track.id]: 2.1, 'sogang-1': 1.1 },
  })
  // 옮긴 것을 다시 옮겨도 같다
  expect(await roundTrip(moved)).toEqual(moved)
})

test('잘리거나 깨진 링크는 이유를 알려주고 아무것도 돌려주지 않는다', async () => {
  const text = await encodeTransfer(full)
  for (const bad of ['', '9abc', text.slice(0, -20), text.slice(0, 40), text.slice(1), `${text}!!`, '1한글'])
    expect(await decodeTransfer(bad)).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
})

test('주소나 붙여 넣은 글에서 옮기기 링크만 골라낸다', () => {
  expect(transferIn('#move=1abc_-9')).toBe('1abc_-9')
  expect(transferIn('https://milky-cute.github.io/naesin-calculator/#move=1abc 나에게')).toBe('1abc')
  expect(transferIn('#home')).toBeNull()
  expect(transferIn('#move=')).toBeNull()
  expect(transferIn('')).toBeNull()
})
