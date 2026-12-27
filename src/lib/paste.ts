import { compact, inferCourse } from './courseInfo'
import { gradeToFill, parseRank } from './rankGrade'
import { parseInteger } from './storage'
import { ACHIEVEMENTS, GRADES, type Achievement, type Course, type GradeValue, type SemesterId, type SubjectGroup } from './types'

export type Column = 'name' | 'group' | 'credits' | 'grade' | 'achievement' | 'rank' | 'headcount'
/** 칸의 번호. 없으면 null */
export type Columns = Record<Column, number | null>

export interface PasteRow {
  name: string
  /** 이름이나 교과 칸으로 알 수 없으면 null. 사람이 골라야 한다 */
  group: SubjectGroup | null
  credits: number | null
  grade: GradeValue
  achievement: Achievement | null
  rank: number | null
  tieCount: number | null
  headcount: number | null
}

export interface PasteItem {
  row: PasteRow
  /** 같은 학기에 이름이 같은 과목이 있으면 그 id */
  courseId: string | null
  /** fill은 빈 등급을 채움, change는 등급이 바뀜, same은 등급이 그대로, duplicate는 표에 같은 과목이 또 있음 */
  status: 'add' | 'fill' | 'change' | 'same' | 'duplicate'
  before: GradeValue
  /** 넣은 뒤의 등급. 등급을 읽지 못했어도 석차로 채워질 수 있다 */
  after: GradeValue
  include: boolean
}

/** 엑셀은 줄바꿈이나 따옴표가 든 칸을 따옴표로 감싼다. 그런 칸을 한 줄로 편다 */
const unwrapCells = (text: string) =>
  text.replace(/(^|\t|\n)"((?:[^"]|"")*)"(?=\t|\n|$)/g, (_, before: string, cell: string) => before + cell.replaceAll('""', '"').replace(/\s+/g, ' '))

/** 탭으로 나뉜 표를 읽는다. 탭이 하나도 없으면 두 칸 이상의 빈칸으로 나눈다 */
export function readTable(text: string): string[][] {
  const lines = text.replace(/\r\n?/g, '\n')
  const hasTabs = lines.includes('\t')
  return (hasTabs ? unwrapCells(lines) : lines)
    .split('\n')
    .map(line => line.split(hasTabs ? '\t' : / {2,}/).map(cell => cell.trim()))
    .filter(cells => cells.some(cell => cell !== ''))
}

const HEADERS: Record<Column, RegExp> = {
  name: /^(교?과목명?|과목이름)$/,
  group: /^교과(군|\(군\))?$/,
  credits: /^(이수)?(학점|단위)수?(\(.*\))?$/,
  grade: /^(석차)?등급/,
  achievement: /^성취도(?!별)/,
  rank: /^석차(?!등급)/,
  headcount: /^(수강자|이수자)수?/,
}

/** 과목 칸이 있는 첫 줄을 머리글로 본다. 없으면 모두 null이다 */
export function findColumns(table: string[][]): Columns {
  const header = table.find(cells => cells.some(cell => HEADERS.name.test(compact(cell)))) ?? []
  const find = (column: Column) => {
    const i = header.findIndex(cell => HEADERS[column].test(compact(cell)))
    return i === -1 ? null : i
  }
  return {
    name: find('name'),
    group: find('group'),
    credits: find('credits'),
    grade: find('grade'),
    achievement: find('achievement'),
    rank: find('rank'),
    headcount: find('headcount'),
  }
}

/** 위에서부터 먼저 맞는 교과. "경제 수학"은 수학이다 */
const GROUP_WORDS: [SubjectGroup, RegExp][] = [
  ['국어', /국어|독서|문학|화법|작문|언어|매체|글쓰기/],
  ['영어', /영어|영미/],
  ['수학', /수학|대수|미적분|기하|확률|통계/],
  ['사회', /사회|역사|한국사|세계사|지리|윤리|경제|정치|법과|시민|도시/],
  ['과학', /과학|물리|화학|생명|지구|역학|물질|세포|전자기|행성|유전/],
  ['기타', /기술|가정|정보|한문|체육|운동|스포츠|음악|미술|연극|중국어|일본어|독일어|프랑스어|스페인어|러시아어|아랍어|베트남어|진로|교양|철학|심리|보건|환경/],
]

function groupOf(cell: string, name: string): SubjectGroup | null {
  const match = (text: string) => GROUP_WORDS.find(([, words]) => words.test(text))?.[0]
  return inferCourse(name)?.group ?? match(compact(cell)) ?? match(compact(name)) ?? null
}

const parseCount = (text: string) => parseInteger(text, 1)

function gradeOf(cell: string, name: string): GradeValue {
  const digit = /^([1-5])(등급)?$/.exec(compact(cell))?.[1]
  if (digit) return GRADES.find(g => g === Number(digit)) ?? null
  // 등급 칸에 숫자 대신 줄표나 P가 있으면 석차등급이 없는 과목이다
  if (/^([-–—·.]|P|해당없음|없음)$/i.test(compact(cell))) return 'none'
  return inferCourse(name) ? 'none' : null
}

const BLANK: Course = { id: '', semester: '1-1', name: '', group: '기타', credits: 4, grade: null, rank: null, tieCount: null, headcount: null }

const TOTAL = /^(합계|소계|총계|계|평균|학점합계|이수학점합계)$/

/** total은 합계 줄에 적힌 학점. 읽은 학점의 합과 견줘 빠진 줄이 없는지 알릴 때 쓴다 */
export function readRows(table: string[][], columns: Columns): { rows: PasteRow[]; total: number | null } {
  const { name: nameAt } = columns
  if (nameAt === null) return { rows: [], total: null }
  const at = (cells: string[], column: Column) => (columns[column] === null ? '' : (cells[columns[column]] ?? ''))

  const rows: PasteRow[] = []
  let total: number | null = null
  for (const cells of table) {
    const name = at(cells, 'name')
    if (cells.some(cell => TOTAL.test(compact(cell)))) {
      total ??= parseCount(at(cells, 'credits'))
      continue
    }
    if (name === '' || HEADERS.name.test(compact(name))) continue

    // "A(178)"처럼 성취도와 수강자 수가, "12(3)/178"처럼 석차와 수강자 수가 한 칸에 있기도 하다
    const [, letter, inAchievement] = /^([A-EP])(?:\((\d+)\))?$/.exec(compact(at(cells, 'achievement')).toUpperCase()) ?? []
    const achievement = ACHIEVEMENTS.find(a => a === letter) ?? null
    const [rankText, inRank = ''] = at(cells, 'rank').split('/')
    const rank = parseRank(rankText)
    const isShared = columns.headcount === columns.rank
    rows.push({
      name,
      group: groupOf(at(cells, 'group'), name),
      credits: parseCount(at(cells, 'credits')),
      grade: gradeOf(at(cells, 'grade'), name),
      achievement,
      rank: rank?.rank ?? null,
      tieCount: rank?.tieCount ?? null,
      headcount: (isShared ? null : parseCount(at(cells, 'headcount'))) ?? parseCount(inRank) ?? parseCount(inAchievement ?? ''),
    })
  }
  return { rows, total }
}

/** 읽은 값을 과목에 합친다. 읽지 못한 칸은 원래 값을 지킨다 */
export function mergeRow(course: Course, row: PasteRow): Course {
  const hasRank = row.rank !== null
  const merged: Course = {
    ...course,
    credits: row.credits ?? course.credits,
    grade: row.grade ?? course.grade,
    rank: hasRank ? row.rank : course.rank,
    // 석차를 새로 읽었으면 예전 동점자 수를 섞지 않는다
    tieCount: hasRank ? row.tieCount : course.tieCount,
    headcount: row.headcount ?? course.headcount,
  }
  return { ...merged, grade: gradeToFill(merged) ?? merged.grade }
}

/** 무엇이 새로 생기고 무엇이 바뀌는지 정한다. 아직 아무것도 바꾸지 않는다 */
export function planPaste(rows: PasteRow[], courses: Course[], semester: SemesterId): PasteItem[] {
  const seen = new Set<string>()
  return rows.map((row): PasteItem => {
    const key = compact(row.name)
    const isDuplicate = seen.has(key)
    seen.add(key)
    const course = courses.find(c => c.semester === semester && compact(c.name) === key)
    const base = { row, courseId: course?.id ?? null, before: course?.grade ?? null, after: mergeRow(course ?? BLANK, row).grade, include: !isDuplicate }
    if (isDuplicate) return { ...base, status: 'duplicate' }
    if (!course) return { ...base, status: 'add' }
    if (base.after === course.grade) return { ...base, status: 'same' }
    return { ...base, status: course.grade === null ? 'fill' : 'change' }
  })
}
