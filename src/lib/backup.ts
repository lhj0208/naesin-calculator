import { readJson, writeJson } from './prefs'
import { PREFIX } from './storage'
import type { AppData } from './types'

/** 이 기기에서 마지막으로 내보낸 때. 백업 파일에는 넣지 않는다 */
export const BACKUP_KEY = `${PREFIX}backup`

interface Backup {
  /** YYYY-MM-DD */
  at: string
  /** 그때 데이터의 지문 */
  mark: string
}

/** 키 순서와 상관없이 같은 내용이면 같은 글자 */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join()}]`
  if (typeof v !== 'object' || v === null) return JSON.stringify(v) ?? 'null'
  const entries = Object.entries(v).toSorted(([a], [b]) => (a < b ? -1 : 1))
  return `{${entries.map(([key, value]) => `${JSON.stringify(key)}:${stable(value)}`).join()}}`
}

/** 데이터가 바뀌었는지만 알면 되는 짧은 지문(FNV-1a 두 개) */
function fingerprint(data: AppData): string {
  const text = stable(data)
  let [a, b] = [0x811c9dc5, 0x1000193]
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 0x01000193)
    b = Math.imul(b ^ code, 0x85ebca6b)
  }
  return `${text.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`
}

export function readBackup(s: Storage | null): Backup | null {
  const v = readJson(s, BACKUP_KEY)
  return typeof v?.at === 'string' && typeof v.mark === 'string' ? { at: v.at, mark: v.mark } : null
}

export const markBackup = (s: Storage | null, data: AppData, at: string): void =>
  writeJson(s, BACKUP_KEY, { at, mark: fingerprint(data) } satisfies Backup)

/** stale은 마지막 백업 뒤에 데이터가 바뀌었다는 뜻이다 */
export function backupStatus(data: AppData, saved: Backup | null): 'none' | 'fresh' | 'stale' {
  if (saved === null) return 'none'
  return saved.mark === fingerprint(data) ? 'fresh' : 'stale'
}
