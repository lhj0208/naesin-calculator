import { describe, expect, test } from 'vitest'
import { createDefaultData, createEmptyCollege, createEmptyExtra } from './defaults'
import {
  clearOwnKeys,
  COLLEGE_KEY,
  DATA_KEY,
  EXTRA_KEY,
  loadData,
  parseCollege,
  parseCut,
  parseData,
  parseExtra,
  parseGrades,
  parseInteger,
  parseTarget,
  saveAll,
  saveCells,
  saveCollege,
  saveGrades,
} from './storage'
import { makeCourse } from './testCourse'
import { makeStorage } from './testStorage'
import type { AppData, College, Extra } from './types'

const college: College = {
  list: [
    {
      universityId: 'ajou',
      custom: [{ id: 'c1', unit: '물리학과', name: '가상 전형', type: '교과', cut50: 2.1, cut70: 2.35, resultYear: 2026, minimumMemo: '메모' }],
    },
    { universityId: 'gone-univ', custom: [] },
  ],
  basis: 'rank',
  exam: { ...createEmptyCollege().exam, 수학: 2, 한국사: 4 },
  starred: ['c1', 'yonsei-1'],
}

const extra: Extra = {
  goal: { until: '3-2', credits31: 25, credits32: 0, scale: '9', target9: 1.89 },
  courses: { b: { kind: '체육·예술', achievement: 'C', excluded: false }, a: { kind: null, achievement: null, excluded: true } },
  criteria: [
    { id: 'k1', name: '가상 기준', groups: ['국어', '수학'], weights: [20, 40, 40] },
    { id: 'k2', name: '', groups: null, weights: null },
  ],
  exams: {
    a: {
      parts: [{ name: '중간고사', weight: 30, max: 100, score: 82.5 }],
      final: { weight: null, max: 100 },
      cuts: [90, 80, 70, 60],
    },
  },
  cuts5: { 'konkuk-1': 1.25 },
}

const data: AppData = {
  version: 2,
  courses: [
    makeCourse({ id: 'a', grade: 2, rank: 21, tieCount: 1, headcount: 200 }),
    makeCourse({ id: 'b', grade: 'none', name: '' }),
    makeCourse({ id: 'c' }),
  ],
  scenarios: { A: { a: 1 }, B: {} },
  goal: { target: 1.5, thirdYearCredits: 56 },
  college,
  extra,
}

/** 공개된 버전이 저장하던 모양 */
const { college: _, extra: _extra, ...rest } = data
const v1 = { ...rest, version: 1 }
/** 버전 1에서 읽은 데이터. 새 값은 모두 비어 있다 */
const fromV1 = { ...data, college: createEmptyCollege(), extra: createEmptyExtra() }

/** setItem이 n번째 호출부터 실패하는 저장소. 되돌리기는 성공하도록 한 번만 실패한다 */
function failingOnce(s: Storage, nth: number): Storage {
  let calls = 0
  return {
    ...s,
    getItem: k => s.getItem(k),
    setItem(k, v) {
      calls += 1
      if (calls === nth) throw new Error('full')
      s.setItem(k, v)
    },
  }
}

describe('읽기와 쓰기', () => {
  test('저장한 뒤 읽으면 같은 데이터다', () => {
    const s = makeStorage()
    expect(saveAll(s, data)).toBe(true)
    expect(loadData(s)).toEqual({ kind: 'ok', data, split: true, collegeCorrupt: null, extraCorrupt: null })
    expect(parseData(JSON.stringify(createDefaultData()))).toEqual({ ok: true, data: createDefaultData() })
  })

  test('저장된 값이 없으면 empty다', () => {
    expect(loadData(makeStorage())).toEqual({ kind: 'empty' })
  })

  test('깨진 값은 알리고 그대로 둔다', () => {
    const s = makeStorage({ [DATA_KEY]: '{' })
    expect(loadData(s)).toMatchObject({ kind: 'corrupt', reason: expect.any(String) })
    expect(s.getItem(DATA_KEY)).toBe('{')
  })

  test('저장소가 막히면 unavailable과 false다', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    expect(loadData({ ...makeStorage(), getItem: blocked })).toEqual({ kind: 'unavailable' })
    expect(saveGrades({ ...makeStorage(), setItem: blocked }, data)).toBe(false)
    expect(saveCollege({ ...makeStorage(), setItem: blocked }, college)).toBe(false)
    expect(saveAll({ ...makeStorage(), setItem: blocked }, data)).toBe(false)
  })
})

describe('검증', () => {
  const withCourse = (patch: object) => ({ ...data, courses: [{ ...data.courses[0], ...patch }] })
  test.each([
    ['JSON이 아님', '{'],
    ['객체가 아님', 'null'],
    ['모르는 버전', { ...data, version: 3 }],
    ['학점 0', withCourse({ credits: 0 })],
    ['소수 학점', withCourse({ credits: 1.5 })],
    ['등급 6', withCourse({ grade: 6 })],
    ['모르는 학기', withCourse({ semester: '4-1' })],
    ['모르는 교과군', withCourse({ group: '체육' })],
    ['석차 0', withCourse({ rank: 0 })],
    ['이름이 글자가 아님', withCourse({ name: 3 })],
    ['중복 id', { ...data, courses: [data.courses[0], data.courses[0]] }],
    ['과목 없음', { ...data, courses: undefined }],
    ['목표가 숫자가 아님', { ...data, goal: { target: 'x', thirdYearCredits: null } }],
    ['목표가 범위 밖', { ...data, goal: { target: 6, thirdYearCredits: null } }],
    ['예상 학점이 음수', { ...data, goal: { target: null, thirdYearCredits: -1 } }],
    ['시나리오 등급 0', { ...data, scenarios: { A: { a: 0 }, B: {} } }],
    ['시나리오 없음', { ...data, scenarios: undefined }],
  ])('거절: %s', (_, value) => {
    const text = typeof value === 'string' ? value : JSON.stringify(value)
    expect(parseData(text)).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
  })

  test('모르는 항목은 버린다', () => {
    const text = JSON.stringify({ ...data, unknown: 1, goal: { ...data.goal, unknown: 2 } })
    expect(parseData(text)).toEqual({ ok: true, data })
  })
})

test('초기화는 이 앱의 키만 지운다', () => {
  const s = makeStorage({ 'naesin-calculator:data': '1', 'other-site': '2', 'naesin-calculator:theme': 'dark' })
  clearOwnKeys(s)
  expect(s.length).toBe(1)
  expect(s.getItem('other-site')).toBe('2')
})

test('정수 입력 해석', () => {
  expect(parseInteger('4', 1)).toBe(4)
  expect(parseInteger(' 12 ', 1)).toBe(12)
  expect(['', '0', '1.5', '-1', 'abc', '1e3'].map(t => parseInteger(t, 1))).toEqual([null, null, null, null, null, null])
  expect(parseInteger('0', 0)).toBe(0)
})

test('목표 평균 입력 해석', () => {
  expect(['1', '1.', '1.5', ' 5 ', '2.75'].map(parseTarget)).toEqual([1, 1, 1.5, 5, 2.75])
  expect(['', '0.9', '5.1', '-1', 'abc', '1,5', '1.5.2'].map(parseTarget)).toEqual([null, null, null, null, null, null, null])
})

describe('버전 1 이전', () => {
  test('성적, 예측, 목표를 그대로 두고 빈 대학 정보를 붙인다', () => {
    expect(parseData(JSON.stringify(v1))).toEqual({ ok: true, data: fromV1 })
  })

  test('읽기만으로는 저장된 글자를 바꾸지 않는다', () => {
    const s = makeStorage({ [DATA_KEY]: JSON.stringify(v1) })
    expect(loadData(s)).toEqual({ kind: 'ok', data: fromV1, split: true, collegeCorrupt: null, extraCorrupt: null })
    expect(s.getItem(DATA_KEY)).toBe(JSON.stringify(v1))
  })

  test('버전 1도 검증은 똑같이 한다', () => {
    expect(parseData(JSON.stringify({ ...v1, courses: [{ ...v1.courses[0], credits: 0 }] })).ok).toBe(false)
  })
})

describe('대학 정보 검증', () => {
  const withCollege = (patch: object) => ({ ...data, college: { ...college, ...patch } })
  const withTrack = (patch: object) => withCollege({ list: [{ universityId: 'ajou', custom: [{ ...college.list[0].custom[0], ...patch }] }] })
  test.each([
    ['대학 정보 없음', { ...data, college: undefined }],
    ['목록 없음', withCollege({ list: null })],
    ['같은 대학 두 번', withCollege({ list: [college.list[1], college.list[1]] })],
    ['빈 대학 id', withCollege({ list: [{ universityId: '', custom: [] }] })],
    ['모르는 환산 방법', withCollege({ basis: 'x' })],
    ['관심 전형이 목록이 아님', withCollege({ starred: 'c1' })],
    ['관심 전형 id가 글자가 아님', withCollege({ starred: [1] })],
    ['수능 등급 0', withCollege({ exam: { ...college.exam, 수학: 0 } })],
    ['수능 등급 10', withCollege({ exam: { ...college.exam, 수학: 10 } })],
    ['수능 등급 1.5', withCollege({ exam: { ...college.exam, 수학: 1.5 } })],
    ['컷 0.9', withTrack({ cut70: 0.9 })],
    ['컷 9.1', withTrack({ cut50: 9.1 })],
    ['모르는 유형', withTrack({ type: '논술' })],
    ['학년도가 글자', withTrack({ resultYear: '2026' })],
    ['메모 없음', withTrack({ minimumMemo: undefined })],
    ['같은 전형 id 두 번', withCollege({ list: [{ universityId: 'ajou', custom: [college.list[0].custom[0], college.list[0].custom[0]] }] })],
  ])('거절: %s', (_, value) => {
    expect(parseData(JSON.stringify(value))).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
  })
})

test('입결 컷 입력 해석', () => {
  expect(['1.62', '9', ' 1 ', '2.', '2.5'].map(parseCut)).toEqual([1.62, 9, 1, 2, 2.5])
  expect(['', '0.9', '9.1', 'abc', '1.625', '-2'].map(parseCut)).toEqual([null, null, null, null, null, null])
})

describe('두 칸 저장', () => {
  test('성적 칸은 공개된 버전과 똑같은 모양이고 대학 칸은 따로다', () => {
    const s = makeStorage()
    expect(saveGrades(s, data)).toBe(true)
    expect(JSON.parse(s.getItem(DATA_KEY)!)).toEqual(v1)
    expect(s.getItem(COLLEGE_KEY)).toBeNull()
    expect(saveCollege(s, college)).toBe(true)
    expect(JSON.parse(s.getItem(COLLEGE_KEY)!)).toEqual({ version: 1, ...college })
    expect(parseGrades(s.getItem(DATA_KEY)!)).toEqual({ courses: data.courses, scenarios: data.scenarios, goal: data.goal })
    expect(parseCollege(s.getItem(COLLEGE_KEY)!)).toEqual({ ok: true, college })
  })

  test('대학 칸이 없으면 빈 대학 정보로 읽는다', () => {
    const s = makeStorage({ [DATA_KEY]: JSON.stringify(v1) })
    expect(loadData(s)).toMatchObject({ kind: 'ok', split: true, data: { college: createEmptyCollege() } })
  })

  test('성적 칸 없이 대학 칸만 있어도 대학 정보를 살린다', () => {
    const s = makeStorage()
    saveCollege(s, college)
    expect(loadData(s)).toEqual({ kind: 'ok', data: { ...createDefaultData(), college }, split: true, collegeCorrupt: null, extraCorrupt: null })
  })

  test('대학 칸만 깨졌으면 성적은 읽고 이유를 알린다', () => {
    const s = makeStorage({ [DATA_KEY]: JSON.stringify(v1), [COLLEGE_KEY]: '{' })
    expect(loadData(s)).toEqual({
      kind: 'ok',
      data: fromV1,
      split: true,
      collegeCorrupt: expect.stringMatching(/[가-힣]/),
      extraCorrupt: null,
    })
    expect(s.getItem(COLLEGE_KEY)).toBe('{')
  })

  test('한 칸에 든 버전 2를 읽고, 두 칸으로 옮기면 같은 데이터다', () => {
    const s = makeStorage({ [DATA_KEY]: JSON.stringify(data) })
    expect(loadData(s)).toEqual({ kind: 'ok', data, split: false, collegeCorrupt: null, extraCorrupt: null })
    expect(s.getItem(DATA_KEY)).toBe(JSON.stringify(data))
    expect(saveAll(s, data)).toBe(true)
    expect(loadData(s)).toEqual({ kind: 'ok', data, split: true, collegeCorrupt: null, extraCorrupt: null })
    expect(JSON.parse(s.getItem(DATA_KEY)!)).toEqual(v1)
  })

  test.each([1, 2, 3])('%i번째 쓰기에서 실패하면 세 칸이 모두 그대로다', nth => {
    const oneCell = makeStorage({ [DATA_KEY]: JSON.stringify(data) })
    expect(saveAll(failingOnce(oneCell, nth), data)).toBe(false)
    expect(oneCell.getItem(DATA_KEY)).toBe(JSON.stringify(data))
    expect([oneCell.getItem(COLLEGE_KEY), oneCell.getItem(EXTRA_KEY)]).toEqual([null, null])

    const twoCells = makeStorage()
    saveAll(twoCells, data)
    const before = [DATA_KEY, COLLEGE_KEY, EXTRA_KEY].map(k => twoCells.getItem(k))
    expect(saveAll(failingOnce(twoCells, nth), createDefaultData())).toBe(false)
    expect([DATA_KEY, COLLEGE_KEY, EXTRA_KEY].map(k => twoCells.getItem(k))).toEqual(before)
  })
})

describe('환산 기준과 관심 전형 이전', () => {
  const { starred: _starred, ...old } = college
  test.each([
    ['관심 전형이 없는 예전 데이터의 평균은 자동', { ...old, basis: 'average' }, { basis: 'auto', starred: [] }],
    ['관심 전형이 없는 예전 데이터의 석차는 그대로', { ...old, basis: 'rank' }, { basis: 'rank', starred: [] }],
    ['직접 고른 평균은 그대로', { ...college, basis: 'average' }, { basis: 'average', starred: college.starred }],
    ['자동', { ...college, basis: 'auto' }, { basis: 'auto', starred: college.starred }],
  ])('%s', (_name, saved, expected) => {
    expect(parseData(JSON.stringify({ ...data, college: saved }))).toMatchObject({ ok: true, data: { college: expected } })
    expect(parseCollege(JSON.stringify({ version: 1, ...saved }))).toMatchObject({ ok: true, college: expected })
  })
})

describe('셋째 칸', () => {
  test('새 값은 따로 저장하고 성적 칸은 버전 1 모양 그대로다', () => {
    const s = makeStorage()
    saveAll(s, data)
    expect(JSON.parse(s.getItem(DATA_KEY)!)).toEqual(v1)
    expect(JSON.parse(s.getItem(EXTRA_KEY)!)).toEqual({ version: 1, ...extra })
    expect(parseExtra(s.getItem(EXTRA_KEY)!)).toEqual({ ok: true, extra })
  })

  test('칸이 없으면 비어 있다', () => {
    const s = makeStorage({ [DATA_KEY]: JSON.stringify(v1) })
    expect(loadData(s)).toMatchObject({ kind: 'ok', data: { extra: createEmptyExtra() }, extraCorrupt: null })
  })

  test('이 칸만 깨졌으면 성적과 대학 정보는 읽고 이유를 알린다', () => {
    const s = makeStorage()
    saveAll(s, data)
    s.setItem(EXTRA_KEY, '{')
    expect(loadData(s)).toEqual({
      kind: 'ok',
      data: { ...data, extra: createEmptyExtra() },
      split: true,
      collegeCorrupt: null,
      extraCorrupt: expect.stringMatching(/[가-힣]/),
    })
  })

  test('고른 칸만 쓴다', () => {
    const s = makeStorage()
    expect(saveCells(s, data, ['extra'])).toBe(true)
    expect([s.getItem(DATA_KEY), s.getItem(COLLEGE_KEY)]).toEqual([null, null])
  })

  test('백업 파일에 함께 들어가고, 이 값이 없는 예전 백업도 읽는다', () => {
    expect(parseData(JSON.stringify(data))).toEqual({ ok: true, data })
    const { extra: _old, ...old } = data
    expect(parseData(JSON.stringify(old))).toEqual({ ok: true, data: { ...data, extra: createEmptyExtra() } })
  })

  test('목표 등급제와 5등급 컷이 생기기 전에 저장한 값도 읽는다', () => {
    const { cuts5: _cuts5, ...rest } = extra
    const { scale: _scale, target9: _target9, ...goal } = extra.goal
    expect(parseExtra(JSON.stringify({ version: 1, ...rest, goal }))).toEqual({
      ok: true,
      extra: { ...extra, goal: { ...extra.goal, scale: '5', target9: null }, cuts5: {} },
    })
  })

  test.each([
    ['모르는 등급제', { goal: { ...extra.goal, scale: '7' } }],
    ['9등급 목표가 범위 밖', { goal: { ...extra.goal, target9: 9.5 } }],
    ['5등급 컷이 범위 밖', { cuts5: { x: 5.1 } }],
    ['5등급 컷이 글자', { cuts5: { x: '1.2' } }],
  ])('거절: %s', (_name, patch) => {
    expect(parseExtra(JSON.stringify({ version: 1, ...extra, ...patch }))).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
  })

  test('예전 저장값을 열면 새 칸만 비어 있다', () => {
    const loaded = loadData(makeStorage({ [DATA_KEY]: JSON.stringify(v1) }))
    expect(loaded).toMatchObject({ kind: 'ok', data: { courses: data.courses, extra: { courses: {} } } })
  })

  test.each([
    ['모르는 종류', { a: { kind: '심화', achievement: null, excluded: false } }],
    ['모르는 성취도', { a: { kind: null, achievement: 'F', excluded: false } }],
    ['빼기가 참거짓이 아님', { a: { kind: null, achievement: null, excluded: 1 } }],
  ])('거절: %s', (_name, courses) => {
    expect(parseExtra(JSON.stringify({ version: 1, ...extra, courses }))).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
  })

  test.each([
    ['교과가 빔', { groups: [] }],
    ['모르는 교과', { groups: ['체육'] }],
    ['비율이 두 개', { weights: [50, 50] }],
    ['음수 비율', { weights: [-1, 50, 50] }],
    ['이름이 글자가 아님', { name: 1 }],
  ])('내 기준을 거절: %s', (_name, patch) => {
    const criteria = [{ ...extra.criteria[0], ...patch }]
    expect(parseExtra(JSON.stringify({ version: 1, ...extra, criteria }))).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
  })

  test.each([
    ['점수가 음수', { parts: [{ name: '', weight: 30, max: 100, score: -1 }] }],
    ['비율이 글자', { final: { weight: '30', max: 100 } }],
    ['경계가 세 개', { cuts: [90, 80, 70] }],
  ])('기말 계산을 거절: %s', (_name, patch) => {
    const exams = { a: { ...extra.exams.a, ...patch } }
    expect(parseExtra(JSON.stringify({ version: 1, ...extra, exams }))).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
  })

  test.each([
    ['모르는 기준', { until: '4-1', credits31: null, credits32: null }],
    ['음수 학점', { until: '3-1', credits31: -1, credits32: null }],
    ['소수 학점', { until: '3-1', credits31: null, credits32: 1.5 }],
    ['목표 기준이 없음', undefined],
  ])('거절: %s', (_name, goal) => {
    expect(parseExtra(JSON.stringify({ version: 1, ...extra, goal }))).toEqual({ ok: false, reason: expect.stringMatching(/[가-힣]/) })
  })
})
