import { average, isGraded } from './average'
import { CUTS9, gradeFromRank } from './rankGrade'
import type { Course, SubjectGroup } from './types'

/**
 * 9등급 환산값. 5등급 평균은 그냥 number로 다루고, 9등급 값은 늘 범위로 다뤄 둘을 섞어 쓰지 못하게 한다.
 * 석차 기준처럼 값이 하나면 low와 high가 같다.
 */
export interface Nine {
  low: number
  high: number
}

type Row = readonly [avg: number, low: number, high: number]
const one = (avg: number, nine: number): Row => [avg, nine, nine]

/** 부산교육청 2026-09-04. 5등급 평균, 상위 %, 9등급 */
const BUSAN: readonly (readonly [avg: number, top: number, nine: number])[] = [
  [1, 0.68, 1.28],
  [1.04, 1.01, 1.38],
  [1.08, 1.4, 1.47],
  [1.16, 2.23, 1.68],
  [1.24, 3.16, 1.87],
  [1.33, 4.29, 2.07],
  [1.42, 5.44, 2.25],
  [1.5, 6.49, 2.39],
  [1.66, 8.89, 2.66],
  [1.83, 12.41, 2.98],
  [2, 16.58, 3.3],
  [2.16, 20.64, 3.58],
  [2.33, 25.45, 3.87],
  [2.5, 31, 4.18],
  [2.66, 36.37, 4.45],
  [2.83, 42.75, 4.72],
  [3, 49.96, 5.03],
  [3.5, 69.29, 5.87],
  [4, 85.54, 6.71],
  [5, 100, 9],
]

export type TableId = 'busan' | 'pen' | 'gyeonggi3' | 'gyeonggi2'

interface Table {
  name: string
  /** 화면에 적을 출처와 만든 기준 */
  source: string
  /** 표를 만들 때 쓴 평균. all은 전 과목 학점 가중평균, core는 국영수사과 단순평균 */
  average: 'all' | 'core'
  rows: readonly Row[]
}

/** 같은 상위 %끼리 짝지은 참고 자료다. 공식 환산표는 없다 */
export const TABLES: Record<TableId, Table> = {
  busan: {
    name: '부산 3개 학기',
    source: '부산교육청(2026-09-04): 98개교 15,978명의 세 학기, 전 과목, 학점 반영',
    average: 'all',
    rows: BUSAN.map(([avg, , nine]) => one(avg, nine)),
  },
  // 0.01 간격 401줄을 보간 오차 0.02 이하로 줄였다
  pen: {
    name: '부산 PEN AI',
    source: '부산교육청 진학 PEN AI(2026년 기준): 같은 학생들의 성적을 3학년 1학기 기준으로 보정, 전 과목',
    average: 'all',
    rows: [
      [1, 1, 1.18],
      [1.01, 1.1, 1.2],
      [1.03, 1.14, 1.24],
      [1.3, 1.86, 1.96],
      [1.47, 2.21, 2.31],
      [1.63, 2.48, 2.58],
      [1.77, 2.76, 2.86],
      [2.55, 4.18, 4.28],
      [2.91, 4.82, 4.92],
      [3.76, 6.32, 6.42],
      [4.42, 7.55, 7.65],
      [4.58, 7.79, 7.89],
      [4.67, 8.01, 8.11],
      [4.81, 8.23, 8.33],
      [4.94, 8.56, 8.66],
      [4.98, 8.71, 8.81],
      [5, 8.95, 9],
    ],
  },
  // 재인용으로 확인한 줄만 있다
  gyeonggi3: {
    name: '경기 3개 학기',
    source: '경기진학지도협의회(2026-09-22, 재인용): 106개교 26,511명의 세 학기, 국영수사과, 학점 미반영',
    average: 'core',
    rows: [
      one(1, 1.24),
      one(1.333, 1.9),
      one(1.5, 2.2),
      one(1.667, 2.49),
      one(1.833, 2.77),
      one(2, 3.11),
      one(2.167, 3.37),
      one(2.333, 3.63),
      one(2.5, 3.9),
      one(2.667, 4.15),
      one(2.833, 4.41),
      one(3, 4.72),
      one(3.5, 5.43),
      one(4, 6.21),
      one(4.5, 6.93),
    ],
  },
  // 25줄을 보간 오차 0.01 이하로 줄였다
  gyeonggi2: {
    name: '경기 2개 학기',
    source: '경기진학지도협의회(2026-03, 재인용): 63개교 16,110명의 1학년 두 학기, 공통 12과목, 학점 미반영',
    average: 'core',
    rows: [
      one(1, 1.39),
      one(1.083, 1.53),
      one(1.167, 1.73),
      one(1.417, 2.18),
      one(1.833, 2.88),
      one(1.917, 3),
      one(2, 3.16),
      one(2.25, 3.54),
      one(3, 4.75),
    ],
  },
}

/** 표의 from번째 값이 x일 때 to번째 값. 줄 사이는 직선으로 잇고, 표 밖이면 null */
function lookup(table: readonly (readonly number[])[], x: number, from: number, to: number): number | null {
  const i = table.findIndex(row => x <= row[from])
  if (i === -1 || x < table[0][from]) return null
  const high = table[i]
  if (x === high[from]) return high[to]
  const low = table[i - 1]
  return low[to] + ((high[to] - low[to]) * (x - low[from])) / (high[from] - low[from])
}

export interface Averages {
  /** 전 과목 학점 가중평균 */
  all: number | null
  /** 국영수사과 단순평균. 학점을 곱하지 않는다 */
  core: number | null
}

const CORE: readonly SubjectGroup[] = ['국어', '영어', '수학', '사회', '과학']

export function averagesOf(courses: Course[]): Averages {
  const core = courses.filter(isGraded).filter(c => CORE.includes(c.group))
  return { all: average(courses), core: core.length === 0 ? null : core.reduce((sum, c) => sum + c.grade, 0) / core.length }
}

export interface Converted extends Nine {
  /** 실제로 값을 구한 자료 */
  tables: TableId[]
}

/** 자료마다 만든 기준에 맞는 평균을 넣고, 나온 값을 한 범위로 묶는다. 하나도 없으면 null */
export function convert(ids: readonly TableId[], averages: Averages): Converted | null {
  const found = ids.flatMap(id => {
    const { rows, average: kind } = TABLES[id]
    const avg = averages[kind]
    const [low, high] = avg === null ? [null, null] : [lookup(rows, avg, 0, 1), lookup(rows, avg, 0, 2)]
    return low === null || high === null ? [] : [{ id, low, high }]
  })
  if (found.length === 0) return null
  return { low: Math.min(...found.map(f => f.low)), high: Math.max(...found.map(f => f.high)), tables: found.map(f => f.id) }
}

/** 입결은 대체로 3학년 1학기까지의 성적이다. 두 부산 자료는 같은 학생들로 만들어 함께 쓰지 않는다 */
const COMPARISON: readonly TableId[] = ['pen', 'gyeonggi3']
const THREE_SEMESTERS: readonly TableId[] = ['busan', 'gyeonggi3']

/** 과목이 쌓일수록 전 과목 1등급이 줄어 같은 평균도 더 좋은 9등급 값이 된다. 그래서 쌓인 학기 수에 맞는 자료를 쓴다 */
function positionTables(semesters: number): readonly TableId[] {
  if (semesters <= 2) return ['gyeonggi2']
  return semesters <= 4 ? THREE_SEMESTERS : COMPARISON
}

export interface Position extends Converted {
  semesters: number
  /** 전 과목 1등급. 표의 맨 끝 묶음이라 값이 아니라 high 이내로 읽어야 한다 */
  isTop: boolean
}

/** 지금까지의 성적으로 본 위치 */
export function positionNine(courses: Course[]): Position | null {
  const averages = averagesOf(courses)
  const semesters = new Set(courses.filter(isGraded).map(c => c.semester)).size
  // 두 학기 표는 3.00까지고 국영수사과만 다룬다. 거기에 없으면 세 학기 자료로 구한다
  const converted = convert(positionTables(semesters), averages) ?? convert(THREE_SEMESTERS, averages)
  return converted && { ...converted, semesters, isTop: averages.all === 1 }
}

/** 입결과 견줄 값. 3학년 1학기까지 지금 평균을 유지한다고 본다 */
export const comparisonNine = (courses: Course[]): Converted | null => convert(COMPARISON, averagesOf(courses))

const comparisonRows = COMPARISON.map(id => TABLES[id].rows)
/** 이 범위의 컷만 두 자료를 모두 써서 비교하고 5등급으로 바꾼다 */
export const NINE_TABLE_MIN = Math.max(...comparisonRows.map(rows => rows[0][2]))
export const NINE_TABLE_MAX = Math.min(...comparisonRows.map(rows => rows.at(-1)![1]))

/** 석차와 수강자 수로 구한 9등급의 학점 가중평균. 등급이 없는 과목은 세지 않는다 */
export function nineByRank(courses: Course[]): { average: number | null; used: number; excluded: number } {
  let credits = 0
  let points = 0
  let used = 0
  let excluded = 0
  for (const { rank, tieCount, headcount, ...c } of courses.filter(isGraded)) {
    const nine = rank === null || headcount === null ? null : gradeFromRank({ rank, tieCount, headcount }, CUTS9)
    if (nine === null) {
      excluded += 1
      continue
    }
    used += 1
    credits += c.credits
    points += c.credits * nine
  }
  return { average: used === 0 ? null : points / credits, used, excluded }
}

/** 9등급제 컷에 해당하는 5등급 평균의 범위. 입결과 견주는 자료를 거꾸로 읽는다. low가 더 엄격한 값이다 */
export function fiveByNine(cut: number): { low: number; high: number } | null {
  if (cut < NINE_TABLE_MIN || cut > NINE_TABLE_MAX) return null
  const values = comparisonRows.flatMap(rows => [lookup(rows, cut, 2, 0), lookup(rows, cut, 1, 0)]).filter(v => v !== null)
  return { low: Math.min(...values), high: Math.max(...values) }
}

/** 이 5등급 평균까지 받은 학생이 상위 몇 %인지. 부산 자료의 분포다 */
export const topPercent = (avg: number): number | null => lookup(BUSAN, avg, 0, 1)
