import { PREFIX } from './storage'
import { SEMESTERS, type SemesterId } from './types'

/** 이 기기에만 남는 화면 상태. 백업 파일에는 넣지 않고, 초기화하면 다른 칸과 함께 지워진다 */
export const VIEW_KEY = `${PREFIX}view`

export interface View {
  /** 마지막에 보던 학기 */
  semester: SemesterId | null
  /** 닫은 안내의 이름 */
  seen: string[]
}

/** 저장소가 막힌 브라우저에서는 null */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** 읽지 못하면 null. 잃어도 되는 값만 이 함수로 다룬다 */
export function readJson(s: Storage | null, key: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(s?.getItem(key) ?? 'null')
    return typeof v === 'object' ? (v as Record<string, unknown> | null) : null
  } catch {
    return null
  }
}

export function writeJson(s: Storage | null, key: string, value: object): void {
  try {
    s?.setItem(key, JSON.stringify(value))
  } catch {
    // 저장하지 못해도 이번 화면은 그대로 쓸 수 있다. 성적을 저장하지 못한 것은 App이 알린다
  }
}

export function readView(s: Storage | null): View {
  const v = readJson(s, VIEW_KEY)
  return {
    semester: SEMESTERS.find(id => id === v?.semester) ?? null,
    seen: Array.isArray(v?.seen) ? v.seen.filter(name => typeof name === 'string') : [],
  }
}

export const writeView = (s: Storage | null, patch: Partial<View>): void => writeJson(s, VIEW_KEY, { ...readView(s), ...patch })
