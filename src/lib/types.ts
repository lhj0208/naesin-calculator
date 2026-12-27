export type SemesterId = '1-1' | '1-2' | '2-1' | '2-2' | '3-1' | '3-2'
export type SubjectGroup = '국어' | '수학' | '영어' | '사회' | '과학' | '기타'
export type Grade5 = 1 | 2 | 3 | 4 | 5
/** 'none'은 등급 없음, null은 미입력 */
export type GradeValue = Grade5 | 'none' | null

export interface Course {
  id: string
  semester: SemesterId
  name: string
  group: SubjectGroup
  /** 1 이상의 정수 */
  credits: number
  grade: GradeValue
  rank: number | null
  /** 본인 포함. null이면 1명으로 본다 */
  tieCount: number | null
  headcount: number | null
}

export type ScenarioId = 'A' | 'B'
/** 과목 id → 바꾼 등급 */
export type Overrides = Record<string, Grade5>

export interface Goal {
  target: number | null
  /** 예전 버전이 쓰던 3학년 전체 예상 학점. 옛 탭이 읽으므로 지우지 않는다 */
  thirdYearCredits: number | null
}

/** 목표를 계산할 마지막 학기. 수시는 3-1까지 본다 */
export type GoalUntil = '3-1' | '3-2'

export type GoalScale = '5' | '9'

export interface GoalPlan {
  until: GoalUntil
  /** 등급 없는 과목을 뺀 학기 전체의 예상 학점. null이면 표에 있는 과목만 센다 */
  credits31: number | null
  credits32: number | null
  /** 목표 평균을 적는 등급제. 5면 Goal.target, 9면 target9를 쓴다. 옛 버전은 1~5만 읽으므로 9등급 값은 따로 둔다 */
  scale: GoalScale
  target9: number | null
}

export type CourseKind = '공통' | '일반' | '진로' | '융합' | '체육·예술' | '교양'
/** P는 교양 과목을 이수했다는 뜻이다 */
export type Achievement = 'A' | 'B' | 'C' | 'D' | 'E' | 'P'

export interface CourseExtra {
  kind: CourseKind | null
  achievement: Achievement | null
  /** 비교용 평균에서 뺀다. 전 과목 평균, 목표, 9등급 환산, 대학 판정은 바꾸지 않는다 */
  excluded: boolean
}

/** 이름을 붙여 저장한 평균 기준 */
export interface Criterion {
  id: string
  name: string
  /** null이면 전 과목 */
  groups: SubjectGroup[] | null
  /** 1, 2, 3학년의 비율. null이면 학년을 나누지 않고 학점으로만 평균을 낸다 */
  weights: [number, number, number] | null
}

/** 기말 필요 점수를 구하는 과목 하나의 평가. 빈칸은 null */
export interface ExamPlan {
  /** 이미 끝난 평가. weight는 학기 점수에 들어가는 비율(%) */
  parts: { name: string; weight: number | null; max: number | null; score: number | null }[]
  final: { weight: number | null; max: number | null }
  /** 성취도 A, B, C, D의 경계 점수 */
  cuts: [number, number, number, number]
}

/** 공개된 옛 버전이 모르는 값. 옛 탭이 성적을 고칠 때 지워지지 않게 성적 칸과 따로 저장한다 */
export interface Extra {
  goal: GoalPlan
  /** 과목 id → 값. 아무것도 넣지 않은 과목은 없다 */
  courses: Record<string, CourseExtra>
  criteria: Criterion[]
  /** 과목 id → 평가 */
  exams: Record<string, ExamPlan>
  /** 전형 id → 내가 넣은 5등급제 컷(예측). 없으면 9등급 컷을 환산해 보여준다 */
  cuts5: Record<string, number>
}

export type ExamArea = '국어' | '수학' | '영어' | '사회탐구' | '과학탐구' | '한국사'
export type TrackType = '교과' | '종합' | '과기원'

/** 사용자가 직접 입력한 전형 */
export interface CustomTrack {
  id: string
  /** 모집단위 */
  unit: string
  name: string
  type: TrackType
  /** 컷은 9등급제 기준 1~9 */
  cut50: number | null
  cut70: number | null
  resultYear: number | null
  minimumMemo: string
}

export interface CollegeEntry {
  universityId: string
  custom: CustomTrack[]
}

/** 비교에 쓰는 9등급 환산 방법 */
export type Basis = 'average' | 'rank'

export interface College {
  /** 배열 순서가 화면 순서다 */
  list: CollegeEntry[]
  /** auto는 학점의 80% 이상에 석차가 있으면 석차, 모자라면 평균 */
  basis: Basis | 'auto'
  /** 수능 예상 등급 1~9 */
  exam: Record<ExamArea, number | null>
  /** 관심 전형 id. 배열 순서가 화면 순서다 */
  starred: string[]
}

/** 메모리와 백업 파일의 모양. 브라우저에는 성적, 대학 정보, 새 값을 세 칸에 나눠 저장한다(storage.ts) */
export interface AppData {
  version: 2
  courses: Course[]
  scenarios: Record<ScenarioId, Overrides>
  goal: Goal
  college: College
  extra: Extra
}

export type Grades = Pick<AppData, 'courses' | 'scenarios' | 'goal'>

export const SEMESTERS: readonly SemesterId[] = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2']
export const GROUPS: readonly SubjectGroup[] = ['국어', '수학', '영어', '사회', '과학', '기타']
export const KINDS: readonly CourseKind[] = ['공통', '일반', '진로', '융합', '체육·예술', '교양']
export const ACHIEVEMENTS: readonly Achievement[] = ['A', 'B', 'C', 'D', 'E', 'P']
export const EXAM_AREAS: readonly ExamArea[] = ['국어', '수학', '영어', '사회탐구', '과학탐구', '한국사']
export const TRACK_TYPES: readonly TrackType[] = ['교과', '종합', '과기원']
export const GRADES: readonly Grade5[] = [1, 2, 3, 4, 5]
