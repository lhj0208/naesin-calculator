import { createDefaultData, createEmptyCollege, createEmptyExtra } from './defaults'
import {
  ACHIEVEMENTS,
  EXAM_AREAS,
  GRADES,
  GROUPS,
  KINDS,
  SEMESTERS,
  TRACK_TYPES,
  type AppData,
  type College,
  type CollegeEntry,
  type Course,
  type CourseExtra,
  type Criterion,
  type CustomTrack,
  type ExamArea,
  type ExamPlan,
  type Extra,
  type Goal,
  type GoalPlan,
  type Grades,
  type GradeValue,
  type Overrides,
} from './types'

export const PREFIX = 'naesin-calculator:'
/** 성적 칸. 공개된 버전이 쓰던 { version: 1, courses, scenarios, goal } 모양을 지켜 옛 탭과 함께 쓴다 */
export const DATA_KEY = `${PREFIX}data`
/** 대학 칸. 옛 탭은 이 칸을 모르므로 덮어쓰지 않는다 */
export const COLLEGE_KEY = `${PREFIX}college`
/** 옛 버전이 모르는 새 값. 옛 탭이 성적 칸을 고쳐 써도 지워지지 않게 따로 둔다 */
export const EXTRA_KEY = `${PREFIX}extra`
export const THEME_KEY = `${PREFIX}theme`

/** 화면에 그대로 보여줄 이유를 담는다 */
class InvalidData extends Error {}

type Dict = Record<string, unknown>

function check(ok: boolean, reason: string): asserts ok {
  if (!ok) throw new InvalidData(reason)
}

const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInteger = (v: unknown, min: number): v is number => Number.isSafeInteger(v) && (v as number) >= min
const isOneOf = <T>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v)

function readCourse(v: unknown, index: number): Course {
  const where = `${index + 1}번째 과목`
  check(isDict(v), `${where}을 읽을 수 없어요.`)
  const { id, semester, name, group, credits, grade } = v
  check(typeof id === 'string' && id !== '', `${where}의 id가 잘못됐어요.`)
  check(isOneOf(SEMESTERS, semester), `${where}의 학기가 잘못됐어요.`)
  check(typeof name === 'string', `${where}의 이름이 잘못됐어요.`)
  check(isOneOf(GROUPS, group), `${where}의 교과군이 잘못됐어요.`)
  check(isInteger(credits, 1), `${where}의 학점은 1 이상의 정수여야 해요.`)
  check(isOneOf<GradeValue>([...GRADES, 'none', null], grade), `${where}의 등급이 잘못됐어요.`)
  const count = (key: 'rank' | 'tieCount' | 'headcount') => {
    const n = v[key] ?? null
    check(n === null || isInteger(n, 1), `${where}의 석차 정보는 1 이상의 정수여야 해요.`)
    return n
  }
  return { id, semester, name, group, credits, grade, rank: count('rank'), tieCount: count('tieCount'), headcount: count('headcount') }
}

function readOverrides(v: unknown): Overrides {
  check(isDict(v), '예측 정보를 읽을 수 없어요.')
  return Object.fromEntries(
    Object.entries(v).map(([id, grade]) => {
      check(isOneOf(GRADES, grade), '예측 등급이 잘못됐어요.')
      return [id, grade]
    }),
  )
}

function readGoal(v: unknown): Goal {
  check(isDict(v), '목표 정보를 읽을 수 없어요.')
  const { target, thirdYearCredits } = v
  check(target === null || (typeof target === 'number' && target >= 1 && target <= 5), '목표 평균은 1부터 5 사이의 숫자여야 해요.')
  check(thirdYearCredits === null || isInteger(thirdYearCredits, 0), '3학년 예상 학점은 0 이상의 정수여야 해요.')
  return { target, thirdYearCredits }
}

function readGoalPlan(v: unknown): GoalPlan {
  check(isDict(v), '목표 기준을 읽을 수 없어요.')
  check(isOneOf(['3-1', '3-2'] as const, v.until), '목표 기준 학기가 잘못됐어요.')
  const credits = (key: 'credits31' | 'credits32') => {
    const n = v[key] ?? null
    check(n === null || isInteger(n, 0), '3학년 예상 학점은 0 이상의 정수여야 해요.')
    return n
  }
  // 9등급제 목표가 생기기 전에 저장한 값에는 없다
  const { scale = '5', target9 = null } = v
  check(isOneOf(['5', '9'] as const, scale), '목표 등급제가 잘못됐어요.')
  check(isCut(target9), '9등급제 목표는 1부터 9 사이의 숫자여야 해요.')
  return { until: v.until, credits31: credits('credits31'), credits32: credits('credits32'), scale, target9 }
}

function readCourseExtra(v: unknown): CourseExtra {
  check(isDict(v), '과목 종류와 성취도를 읽을 수 없어요.')
  const { kind, achievement, excluded } = v
  check(isOneOf([...KINDS, null], kind), '과목 종류가 잘못됐어요.')
  check(isOneOf([...ACHIEVEMENTS, null], achievement), '성취도가 잘못됐어요.')
  check(typeof excluded === 'boolean', '평균에서 뺀 과목 정보가 잘못됐어요.')
  return { kind, achievement, excluded }
}

function readCriterion(v: unknown): Criterion {
  check(isDict(v), '내 기준을 읽을 수 없어요.')
  const { id, name, groups, weights } = v
  check(typeof id === 'string' && id !== '' && typeof name === 'string', '내 기준의 이름이 잘못됐어요.')
  check(
    groups === null || (Array.isArray(groups) && groups.length > 0 && groups.every(g => isOneOf(GROUPS, g))),
    '내 기준의 교과가 잘못됐어요.',
  )
  check(weights === null || (Array.isArray(weights) && weights.length === 3 && weights.every(w => isInteger(w, 0))), '내 기준의 학년 비율이 잘못됐어요.')
  return { id, name, groups, weights: weights as Criterion['weights'] }
}

function readExamPlan(v: unknown): ExamPlan {
  check(isDict(v) && Array.isArray(v.parts) && isDict(v.final) && Array.isArray(v.cuts), '기말 계산에 넣은 값을 읽을 수 없어요.')
  const amount = (n: unknown): number | null => {
    check(n === null || (typeof n === 'number' && Number.isFinite(n) && n >= 0), '기말 계산의 숫자가 잘못됐어요.')
    return n
  }
  const cuts = v.cuts.map(amount)
  check(cuts.length === 4 && !cuts.includes(null), '성취도 경계 점수가 잘못됐어요.')
  return {
    parts: v.parts.map(p => {
      check(isDict(p) && typeof p.name === 'string', '평가 이름이 잘못됐어요.')
      return { name: p.name, weight: amount(p.weight), max: amount(p.max), score: amount(p.score) }
    }),
    final: { weight: amount(v.final.weight), max: amount(v.final.max) },
    cuts: cuts as ExamPlan['cuts'],
  }
}

function readExtra(v: unknown): Extra {
  check(isDict(v), '더 적은 정보를 읽을 수 없어요.')
  check(isDict(v.courses), '과목 종류와 성취도를 읽을 수 없어요.')
  check(Array.isArray(v.criteria), '내 기준 목록이 없어요.')
  check(isDict(v.exams), '기말 계산에 넣은 값을 읽을 수 없어요.')
  const { cuts5 = {} } = v
  check(isDict(cuts5), '5등급 컷을 읽을 수 없어요.')
  const criteria = v.criteria.map(readCriterion)
  check(isUnique(criteria.map(c => c.id)), 'id가 같은 내 기준이 있어요.')
  return {
    goal: readGoalPlan(v.goal),
    courses: Object.fromEntries(Object.entries(v.courses).map(([id, info]) => [id, readCourseExtra(info)])),
    criteria,
    exams: Object.fromEntries(Object.entries(v.exams).map(([id, plan]) => [id, readExamPlan(plan)])),
    cuts5: Object.fromEntries(
      Object.entries(cuts5).map(([id, cut]) => {
        check(typeof cut === 'number' && cut >= 1 && cut <= 5, '5등급 컷은 1부터 5 사이의 숫자여야 해요.')
        return [id, cut]
      }),
    ),
  }
}

const isCut = (v: unknown): v is number | null => v === null || (typeof v === 'number' && v >= 1 && v <= 9)
const isUnique = (ids: string[]) => new Set(ids).size === ids.length

function readCustomTrack(v: unknown): CustomTrack {
  check(isDict(v), '직접 입력한 전형을 읽을 수 없어요.')
  const { id, unit, name, type, cut50, cut70, resultYear, minimumMemo } = v
  check(typeof id === 'string' && id !== '', '직접 입력한 전형의 id가 잘못됐어요.')
  check(
    typeof unit === 'string' && typeof name === 'string' && typeof minimumMemo === 'string',
    '직접 입력한 전형의 이름이나 메모가 잘못됐어요.',
  )
  check(isOneOf(TRACK_TYPES, type), '직접 입력한 전형의 유형이 잘못됐어요.')
  check(isCut(cut50) && isCut(cut70), '직접 입력한 입결은 1부터 9 사이의 숫자여야 해요.')
  check(resultYear === null || isInteger(resultYear, 1), '직접 입력한 입결 학년도가 잘못됐어요.')
  return { id, unit, name, type, cut50, cut70, resultYear, minimumMemo }
}

function readCollegeEntry(v: unknown): CollegeEntry {
  check(isDict(v) && typeof v.universityId === 'string' && v.universityId !== '', '대학 목록이 잘못됐어요.')
  check(Array.isArray(v.custom), '직접 입력한 전형 목록이 없어요.')
  const custom = v.custom.map(readCustomTrack)
  check(isUnique(custom.map(t => t.id)), 'id가 같은 직접 입력 전형이 있어요.')
  return { universityId: v.universityId, custom }
}

function readCollege(v: unknown): College {
  check(isDict(v), '대학 정보가 없어요.')
  check(Array.isArray(v.list), '대학 목록이 없어요.')
  const list = v.list.map(readCollegeEntry)
  check(isUnique(list.map(e => e.universityId)), '같은 대학이 두 번 들어 있어요.')
  check(isOneOf(['auto', 'average', 'rank'] as const, v.basis), '환산 방법이 잘못됐어요.')
  const { exam } = v
  check(isDict(exam), '수능 예상 등급이 없어요.')
  const grades = EXAM_AREAS.map(area => {
    const grade = exam[area] ?? null
    check(grade === null || (isInteger(grade, 1) && grade <= 9), '수능 예상 등급은 1부터 9까지의 정수여야 해요.')
    return [area, grade]
  })
  const { starred } = v
  check(
    starred === undefined || (Array.isArray(starred) && starred.every(id => typeof id === 'string')),
    '관심 전형이 잘못됐어요.',
  )
  return {
    list,
    // 관심 전형이 생기기 전에는 평균이 처음 값이라, 직접 고른 값인지 알 수 없다
    basis: starred === undefined && v.basis === 'average' ? 'auto' : v.basis,
    exam: Object.fromEntries(grades) as Record<ExamArea, number | null>,
    starred: [...new Set((starred ?? []) as string[])],
  }
}

function parseJson(text: string): Dict {
  let v: unknown
  try {
    v = JSON.parse(text)
  } catch {
    throw new InvalidData('파일이 깨졌거나 JSON 형식이 아니에요.')
  }
  check(isDict(v), '내신 계산기 데이터가 아니에요.')
  return v
}

function readGrades(v: Dict): Grades {
  check(v.version === 1 || v.version === 2, '이 앱이 모르는 버전의 데이터예요.')
  check(Array.isArray(v.courses), '과목 목록이 없어요.')
  const courses = v.courses.map(readCourse)
  check(isUnique(courses.map(c => c.id)), 'id가 같은 과목이 있어요.')
  check(isDict(v.scenarios), '예측 정보가 없어요.')
  return {
    courses,
    scenarios: { A: readOverrides(v.scenarios.A), B: readOverrides(v.scenarios.B) },
    goal: readGoal(v.goal),
  }
}

type Parsed<T> = ({ ok: true } & T) | { ok: false; reason: string }

/** 검증에 걸리면 화면에 보여줄 이유를 돌려준다 */
function attempt<T extends object>(read: () => T): Parsed<T> {
  try {
    return { ok: true, ...read() }
  } catch (e) {
    if (e instanceof InvalidData) return { ok: false, reason: e.message }
    throw e
  }
}

/** 백업 파일. 버전 1에는 대학 정보가 없고, 버전 2에는 함께 들어 있다 */
export function parseData(text: string): Parsed<{ data: AppData }> {
  return attempt(() => {
    const v = parseJson(text)
    const grades = readGrades(v)
    return {
      data: {
        version: 2 as const,
        ...grades,
        college: v.version === 1 ? createEmptyCollege() : readCollege(v.college),
        // 이 값이 생기기 전의 백업에는 없다
        extra: v.extra === undefined ? createEmptyExtra() : readExtra(v.extra),
      },
    }
  })
}

/** 성적 칸의 글자 */
export function parseGrades(text: string): Grades | null {
  const parsed = attempt(() => ({ grades: readGrades(parseJson(text)) }))
  return parsed.ok ? parsed.grades : null
}

/** 대학 칸의 글자 */
export function parseCollege(text: string): Parsed<{ college: College }> {
  return attempt(() => {
    const v = parseJson(text)
    check(v.version === 1, '이 앱이 모르는 버전의 대학 정보예요.')
    return { college: readCollege(v) }
  })
}

/** 셋째 칸의 글자 */
export function parseExtra(text: string): Parsed<{ extra: Extra }> {
  return attempt(() => {
    const v = parseJson(text)
    check(v.version === 1, '이 앱이 모르는 버전의 정보예요.')
    return { extra: readExtra(v) }
  })
}

type Loaded =
  | {
      kind: 'ok'
      data: AppData
      /** false면 성적과 대학 정보가 한 칸에 든 버전 2라서 나눠 옮겨야 한다 */
      split: boolean
      /** 대학 칸만 읽지 못한 이유 */
      collegeCorrupt: string | null
      /** 셋째 칸만 읽지 못한 이유 */
      extraCorrupt: string | null
    }
  | { kind: 'empty' }
  /** 성적 칸을 읽지 못함. data에는 기본 성적과, 대학 칸이 멀쩡하면 그 대학 정보가 있다. 셋째 칸도 같다 */
  | { kind: 'corrupt'; reason: string; data: AppData; collegeCorrupt: string | null; extraCorrupt: string | null }
  | { kind: 'unavailable' }

export function loadData(s: Storage): Loaded {
  let text: string | null
  let collegeText: string | null
  let extraText: string | null
  try {
    text = s.getItem(DATA_KEY)
    collegeText = s.getItem(COLLEGE_KEY)
    extraText = s.getItem(EXTRA_KEY)
  } catch {
    return { kind: 'unavailable' }
  }
  if (text === null && collegeText === null && extraText === null) return { kind: 'empty' }

  const parsed: ReturnType<typeof parseData> =
    text === null ? { ok: true, data: createDefaultData() } : parseData(text)
  const college = collegeText === null ? null : parseCollege(collegeText)
  const extra = extraText === null ? null : parseExtra(extraText)
  const base = parsed.ok ? parsed.data : createDefaultData()
  const data: AppData = {
    ...base,
    ...(college && { college: college.ok ? college.college : createEmptyCollege() }),
    ...(extra && { extra: extra.ok ? extra.extra : createEmptyExtra() }),
  }
  const collegeCorrupt = college === null || college.ok ? null : college.reason
  const extraCorrupt = extra === null || extra.ok ? null : extra.reason
  if (!parsed.ok) return { kind: 'corrupt', reason: parsed.reason, data, collegeCorrupt, extraCorrupt }

  const oneCell = text !== null && college === null && (JSON.parse(text) as Dict).version === 2
  return { kind: 'ok', data, split: !oneCell, collegeCorrupt, extraCorrupt }
}

function write(s: Storage, key: string, value: object): boolean {
  try {
    s.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const saveGrades = (s: Storage, { courses, scenarios, goal }: Grades): boolean =>
  write(s, DATA_KEY, { version: 1, courses, scenarios, goal })

export const saveCollege = (s: Storage, college: College): boolean => write(s, COLLEGE_KEY, { version: 1, ...college })

export const saveExtra = (s: Storage, extra: Extra): boolean => write(s, EXTRA_KEY, { version: 1, ...extra })

export type Cell = 'college' | 'extra' | 'grades'

/** 성적 칸을 나중에 쓴다. 한 칸에 든 버전 2를 옮길 때 실패해도 원래 데이터가 성적 칸에 그대로 남는다 */
const CELLS: readonly { cell: Cell; key: string; save(s: Storage, data: AppData): boolean }[] = [
  { cell: 'college', key: COLLEGE_KEY, save: (s, data) => saveCollege(s, data.college) },
  { cell: 'extra', key: EXTRA_KEY, save: (s, data) => saveExtra(s, data.extra) },
  { cell: 'grades', key: DATA_KEY, save: saveGrades },
]

/** 고른 칸을 모두 바꾸거나 모두 그대로 둔다 */
export function saveCells(s: Storage, data: AppData, cells: readonly Cell[]): boolean {
  const written: { key: string; before: string | null }[] = []
  for (const { cell, key, save } of CELLS) {
    if (!cells.includes(cell)) continue
    let before: string | null
    try {
      before = s.getItem(key)
    } catch {
      return false
    }
    if (save(s, data)) {
      written.push({ key, before })
      continue
    }
    for (const done of written.toReversed()) {
      try {
        // 방금 쓴 값을 먼저 비워야 공간이 모자랄 때도 원래 값이 들어간다
        s.removeItem(done.key)
        if (done.before !== null) s.setItem(done.key, done.before)
      } catch {
        // 되돌리지 못해도 성적 칸은 원래 값 그대로다
      }
    }
    return false
  }
  return true
}

export const saveAll = (s: Storage, data: AppData): boolean => saveCells(s, data, CELLS.map(c => c.cell))

/** 같은 주소의 다른 사이트 값은 건드리지 않고 이 앱의 키만 지운다 */
export function clearOwnKeys(s: Storage): void {
  const keys = Array.from({ length: s.length }, (_, i) => s.key(i))
  for (const key of keys) if (key?.startsWith(PREFIX)) s.removeItem(key)
}

/** 숫자로만 된 min 이상의 정수. 아니면 null */
export function parseInteger(text: string, min: number): number | null {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const n = Number(trimmed)
  return isInteger(n, min) ? n : null
}

/** 1부터 5까지의 목표 평균. 아니면 null */
export function parseTarget(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d+(\.\d*)?$/.test(trimmed)) return null
  const n = Number(trimmed)
  return n >= 1 && n <= 5 ? n : null
}

/** 0부터 1000까지, 소수 둘째 자리까지의 점수나 비율. 아니면 null */
export function parseScore(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(trimmed)) return null
  const n = Number(trimmed)
  return n <= 1000 ? n : null
}

/** 1부터 9까지, 소수 둘째 자리까지의 입결 컷. 아니면 null */
export function parseCut(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d(\.\d{0,2})?$/.test(trimmed)) return null
  const n = Number(trimmed)
  return n >= 1 && n <= 9 ? n : null
}
