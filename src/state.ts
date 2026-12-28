import { tracksOf } from './lib/college/data'
import { compact, EMPTY_COURSE_EXTRA, inferCourse } from './lib/courseInfo'
import { mergeRow, type PasteItem } from './lib/paste'
import { createDefaultData } from './lib/defaults'
import { gradeToFill } from './lib/rankGrade'
import type {
  AppData,
  College,
  CollegeEntry,
  Course,
  CourseExtra,
  Criterion,
  CustomTrack,
  ExamArea,
  ExamPlan,
  Extra,
  Goal,
  GoalPlan,
  Grade5,
  Grades,
  ScenarioId,
  SemesterId,
} from './lib/types'

export type Action =
  /** 만들자마자 펼칠 수 있게 id를 정해 넘길 수 있다 */
  | { type: 'addCourse'; semester: SemesterId; id?: string }
  | { type: 'updateCourse'; id: string; patch: Partial<Omit<Course, 'id'>> }
  | { type: 'removeCourse'; id: string }
  /** 과목을 모두 지우고 빈 상태로 시작한다. 목표와 대학 목록은 그대로 둔다 */
  | { type: 'startEmpty' }
  /** 과목의 이름, 학점, 교과군, 종류만 옮긴다. 이미 있는 이름은 건너뛴다 */
  | { type: 'copySemester'; from: SemesterId; to: SemesterId }
  /** 미리보기에서 고른 줄만 넣는다. 읽지 못한 칸은 원래 값을 지킨다 */
  | { type: 'applyPaste'; semester: SemesterId; items: PasteItem[] }
  | { type: 'setCourseExtra'; id: string; patch: Partial<CourseExtra> }
  /** 전형의 5등급 컷(예측). null이면 비워 표의 범위나 환산값으로 돌아간다 */
  | { type: 'setCut5'; id: string; cut: number | null }
  | { type: 'setExamPlan'; id: string; plan: ExamPlan }
  /** 이름이 한국사로 시작하는 과목을 비교용 평균에서 한꺼번에 빼거나 넣는다 */
  | { type: 'excludeHistory'; excluded: boolean }
  /** 같은 id가 있으면 고치고 없으면 더한다 */
  | { type: 'saveCriterion'; criterion: Criterion }
  | { type: 'removeCriterion'; id: string }
  /** 이름으로 알 수 있는 과목이면 비어 있는 칸만 채운다 */
  | { type: 'fillFromName'; id: string }
  /** 그 학기에서 수강자 수가 빈 과목만 채운다. 석차등급이 없는 과목은 건너뛴다 */
  | { type: 'fillHeadcount'; semester: SemesterId; headcount: number }
  /** 같은 학기 안에서 한 칸 옮긴다 */
  | { type: 'moveCourse'; id: string; delta: -1 | 1 }
  | { type: 'setOverride'; scenario: ScenarioId; id: string; grade: Grade5 | null }
  | { type: 'setGoal'; patch: Partial<Goal> }
  | { type: 'setGoalPlan'; patch: Partial<GoalPlan> }
  | { type: 'addUniversity'; universityId: string }
  | { type: 'removeUniversity'; universityId: string }
  | { type: 'moveUniversity'; universityId: string; delta: -1 | 1 }
  | { type: 'setBasis'; basis: College['basis'] }
  | { type: 'setExam'; area: ExamArea; grade: number | null }
  | { type: 'toggleStar'; id: string }
  /** 만들자마자 상세 창을 열 수 있게 id를 정해 넘길 수 있다 */
  | { type: 'addCustomTrack'; universityId: string; id?: string }
  | { type: 'updateCustomTrack'; universityId: string; id: string; patch: Partial<Omit<CustomTrack, 'id'>> }
  | { type: 'removeCustomTrack'; universityId: string; id: string }
  | { type: 'replaceGrades'; grades: Grades }
  | { type: 'setCollege'; college: College }
  | { type: 'setExtra'; extra: Extra }
  | { type: 'replace'; data: AppData }

function without<T>(record: Record<string, T>, id: string): Record<string, T> {
  const { [id]: _, ...rest } = record
  return rest
}

/** 과목을 비워도 잃을 것이 없는 처음 상태. 목표와 대학 목록은 비울 때 남으므로 보지 않는다 */
export function isUntouched({ courses, scenarios, extra }: AppData): boolean {
  const isEmpty = [scenarios.A, scenarios.B, extra.courses, extra.exams].every(record => Object.keys(record).length === 0)
  return isEmpty && JSON.stringify(courses) === JSON.stringify(createDefaultData().courses)
}

export const isHistory = (c: Course) => c.name.startsWith('한국사')

/** 모두 비었으면 값을 남기지 않는다 */
function withCourseExtra(state: AppData, id: string, patch: Partial<CourseExtra>): AppData {
  const { courses } = state.extra
  const next = { ...(courses[id] ?? EMPTY_COURSE_EXTRA), ...patch }
  const isEmpty = next.kind === null && next.achievement === null && !next.excluded
  return { ...state, extra: { ...state.extra, courses: isEmpty ? without(courses, id) : { ...courses, [id]: next } } }
}

const withCollege = (state: AppData, patch: Partial<College>): AppData => ({
  ...state,
  college: { ...state.college, ...patch },
})

/** 목록에서 빠진 전형의 5등급 컷을 지운다 */
function dropCuts5(state: AppData, gone: ReadonlySet<string>): AppData {
  const { cuts5 } = state.extra
  const left = Object.entries(cuts5).filter(([id]) => !gone.has(id))
  return left.length === Object.keys(cuts5).length ? state : { ...state, extra: { ...state.extra, cuts5: Object.fromEntries(left) } }
}

const withCustom = (state: AppData, universityId: string, change: (custom: CustomTrack[]) => CustomTrack[]): AppData =>
  withCollege(state, {
    list: state.college.list.map(
      (e): CollegeEntry => (e.universityId === universityId ? { ...e, custom: change(e.custom) } : e),
    ),
  })

const newCourse = (semester: SemesterId, id: string = crypto.randomUUID()): Course => ({
  id,
  semester,
  name: '',
  group: '기타',
  credits: 4,
  grade: null,
  rank: null,
  tieCount: null,
  headcount: null,
})

function pasteOne(state: AppData, { row, courseId }: PasteItem, semester: SemesterId): AppData {
  const old = state.courses.find(c => c.id === courseId)
  const base = old ?? { ...newCourse(semester), name: row.name, group: row.group ?? '기타' }
  const course = mergeRow(base, row)
  const next = { ...state, courses: old ? state.courses.map(c => (c === old ? course : c)) : [...state.courses, course] }
  const patch: Partial<CourseExtra> = {}
  if (row.achievement !== null) patch.achievement = row.achievement
  const known = inferCourse(row.name)
  if (known && !state.extra.courses[course.id]?.kind) patch.kind = known.kind
  return Object.keys(patch).length === 0 ? next : withCourseExtra(next, course.id, patch)
}

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'addCourse':
      return { ...state, courses: [...state.courses, newCourse(action.semester, action.id)] }
    case 'updateCourse':
      return { ...state, courses: state.courses.map(c => (c.id === action.id ? { ...c, ...action.patch } : c)) }
    case 'removeCourse':
      return {
        ...state,
        courses: state.courses.filter(c => c.id !== action.id),
        scenarios: { A: without(state.scenarios.A, action.id), B: without(state.scenarios.B, action.id) },
        // 지울 값이 없으면 셋째 칸을 다시 저장하지 않는다
        extra: [state.extra.courses, state.extra.exams].some(record => Object.hasOwn(record, action.id))
          ? { ...state.extra, courses: without(state.extra.courses, action.id), exams: without(state.extra.exams, action.id) }
          : state.extra,
      }
    case 'startEmpty':
      return { ...state, courses: [], scenarios: { A: {}, B: {} }, extra: { ...state.extra, courses: {}, exams: {} } }
    case 'copySemester': {
      const taken = new Set(state.courses.filter(c => c.semester === action.to).map(c => compact(c.name)))
      const sources = state.courses.filter(c => c.semester === action.from && c.name.trim() !== '' && !taken.has(compact(c.name)))
      return sources.reduce((next, { id, name, group, credits, grade }) => {
        const course: Course = { ...newCourse(action.to), name, group, credits, grade: grade === 'none' ? 'none' : null }
        const kind = state.extra.courses[id]?.kind ?? null
        const added = { ...next, courses: [...next.courses, course] }
        return kind === null ? added : withCourseExtra(added, course.id, { kind })
      }, state)
    }
    case 'applyPaste':
      return action.items.filter(item => item.include).reduce((next, item) => pasteOne(next, item, action.semester), state)
    case 'setCourseExtra':
      return withCourseExtra(state, action.id, action.patch)
    case 'setCut5': {
      const { cuts5 } = state.extra
      return { ...state, extra: { ...state.extra, cuts5: action.cut === null ? without(cuts5, action.id) : { ...cuts5, [action.id]: action.cut } } }
    }
    case 'setExamPlan':
      return { ...state, extra: { ...state.extra, exams: { ...state.extra.exams, [action.id]: action.plan } } }
    case 'excludeHistory':
      return state.courses
        .filter(isHistory)
        .reduce((next, c) => withCourseExtra(next, c.id, { excluded: action.excluded }), state)
    case 'saveCriterion': {
      const { criteria } = state.extra
      const { criterion } = action
      const next = criteria.some(c => c.id === criterion.id) ? criteria.map(c => (c.id === criterion.id ? criterion : c)) : [...criteria, criterion]
      return { ...state, extra: { ...state.extra, criteria: next } }
    }
    case 'removeCriterion':
      return { ...state, extra: { ...state.extra, criteria: state.extra.criteria.filter(c => c.id !== action.id) } }
    case 'fillFromName': {
      const course = state.courses.find(c => c.id === action.id)
      const known = course && inferCourse(course.name)
      if (!known) return state
      const filled: Course = {
        ...course,
        group: course.group === '기타' ? known.group : course.group,
        grade: course.grade ?? 'none',
      }
      const next = { ...state, courses: state.courses.map(c => (c === course ? filled : c)) }
      return state.extra.courses[course.id]?.kind ? next : withCourseExtra(next, course.id, { kind: known.kind })
    }
    case 'fillHeadcount':
      return {
        ...state,
        courses: state.courses.map(c => {
          if (c.semester !== action.semester || c.headcount !== null || c.grade === 'none') return c
          const filled = { ...c, headcount: action.headcount }
          return { ...filled, grade: gradeToFill(filled) ?? c.grade }
        }),
      }
    case 'moveCourse': {
      const { courses } = state
      const from = courses.findIndex(c => c.id === action.id)
      if (from === -1) return state
      // 배열에는 다른 학기의 과목이 사이에 끼어 있을 수 있다
      let to = from + action.delta
      while (courses[to] && courses[to].semester !== courses[from].semester) to += action.delta
      if (!courses[to]) return state
      return { ...state, courses: courses.with(from, courses[to]).with(to, courses[from]) }
    }
    case 'setOverride': {
      const current = state.scenarios[action.scenario]
      const next = action.grade === null ? without(current, action.id) : { ...current, [action.id]: action.grade }
      return { ...state, scenarios: { ...state.scenarios, [action.scenario]: next } }
    }
    case 'setGoal':
      return { ...state, goal: { ...state.goal, ...action.patch } }
    case 'setGoalPlan':
      return { ...state, extra: { ...state.extra, goal: { ...state.extra.goal, ...action.patch } } }
    case 'addUniversity': {
      const { list } = state.college
      if (list.some(e => e.universityId === action.universityId)) return state
      return withCollege(state, { list: [...list, { universityId: action.universityId, custom: [] }] })
    }
    case 'removeUniversity': {
      const { list, starred } = state.college
      const custom = list.find(e => e.universityId === action.universityId)?.custom ?? []
      const gone = new Set([...tracksOf(action.universityId), ...custom].map(t => t.id))
      return withCollege(dropCuts5(state, gone), {
        list: list.filter(e => e.universityId !== action.universityId),
        starred: starred.filter(id => !gone.has(id)),
      })
    }
    case 'toggleStar': {
      const { starred } = state.college
      return withCollege(state, {
        starred: starred.includes(action.id) ? starred.filter(id => id !== action.id) : [...starred, action.id],
      })
    }
    case 'moveUniversity': {
      const { list } = state.college
      const from = list.findIndex(e => e.universityId === action.universityId)
      const to = from + action.delta
      if (from === -1 || to < 0 || to >= list.length) return state
      return withCollege(state, { list: list.with(from, list[to]).with(to, list[from]) })
    }
    case 'setBasis':
      return withCollege(state, { basis: action.basis })
    case 'setExam':
      return withCollege(state, { exam: { ...state.college.exam, [action.area]: action.grade } })
    case 'addCustomTrack': {
      const track: CustomTrack = {
        id: action.id ?? crypto.randomUUID(),
        unit: '',
        name: '',
        type: '교과',
        cut50: null,
        cut70: null,
        resultYear: null,
        minimumMemo: '',
      }
      return withCustom(state, action.universityId, custom => [...custom, track])
    }
    case 'updateCustomTrack':
      return withCustom(state, action.universityId, custom =>
        custom.map(t => (t.id === action.id ? { ...t, ...action.patch } : t)),
      )
    case 'removeCustomTrack': {
      const next = withCustom(dropCuts5(state, new Set([action.id])), action.universityId, custom => custom.filter(t => t.id !== action.id))
      return withCollege(next, { starred: next.college.starred.filter(id => id !== action.id) })
    }
    case 'replaceGrades':
      return { ...state, ...action.grades }
    case 'setCollege':
      return { ...state, college: action.college }
    case 'setExtra':
      return { ...state, extra: action.extra }
    case 'replace':
      return action.data
  }
}
