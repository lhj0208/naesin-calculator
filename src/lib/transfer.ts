import { parseData } from './storage'
import { GROUPS, SEMESTERS, type AppData, type GradeValue } from './types'

/**
 * 성적을 주소의 # 뒤에 담는다. # 뒤의 글자는 서버로 가지 않는다.
 *
 * 백업과 같은 내용이지만 짧게 만들려고 과목은 이름표 없는 배열로, 긴 id는 번호로 바꾼 뒤 압축한다.
 */
const NAME = 'move'
/** 맨 앞 글자가 방식이다. 압축하지 못하는 브라우저는 plain을 쓴다 */
const DEFLATED = '1'
const PLAIN = '0'
/** 일부러 크게 부풀려지는 링크를 막는다. 실제 데이터는 수십 KB다 */
const MAX_BYTES = 2_000_000

type PackedCourse = [semester: number, name: string, group: number, credits: number, grade: GradeValue, ...ranks: (number | null)[]]

/** 과목 id 대신 번호를 키로 쓴다. 과목이 없는 값은 버린다 */
const rekey = <T>(record: Record<string, T>, names: Map<string, string>): Record<string, T> =>
  Object.fromEntries(Object.entries(record).flatMap(([id, value]) => (names.has(id) ? [[names.get(id)!, value]] : [])))

function pack({ courses, scenarios, goal, college, extra }: AppData) {
  const courseIds = new Map(courses.map((c, i) => [c.id, `m${i}`]))
  const trackIds = new Map(college.list.flatMap(e => e.custom).map((t, i) => [t.id, `t${i}`]))
  return {
    c: courses.map(({ semester, name, group, credits, grade, rank, tieCount, headcount }): PackedCourse => {
      const packed: PackedCourse = [SEMESTERS.indexOf(semester), name, GROUPS.indexOf(group), credits, grade, rank, tieCount, headcount]
      while (packed.at(-1) === null) packed.pop()
      return packed
    }),
    s: { A: rekey(scenarios.A, courseIds), B: rekey(scenarios.B, courseIds) },
    g: goal,
    u: {
      ...college,
      list: college.list.map(e => ({ ...e, custom: e.custom.map(t => ({ ...t, id: trackIds.get(t.id) })) })),
      starred: college.starred.map(id => trackIds.get(id) ?? id),
    },
    x: {
      ...extra,
      courses: rekey(extra.courses, courseIds), exams: rekey(extra.exams, courseIds),
      cuts5: Object.fromEntries(Object.entries(extra.cuts5).map(([id, cut]) => [trackIds.get(id) ?? id, cut])),
    },
  }
}

/** 백업 파일과 같은 모양의 글자로 되돌린다. 값이 맞는지는 parseData가 검사한다 */
function unpack(text: string): string {
  const { c, s, g, u, x } = JSON.parse(text) as ReturnType<typeof pack>
  const courses = c.map(([semester, name, group, credits, grade = null, rank = null, tieCount = null, headcount = null], i) => ({
    id: `m${i}`,
    semester: SEMESTERS[semester],
    name,
    group: GROUPS[group],
    credits,
    grade,
    rank,
    tieCount,
    headcount,
  }))
  return JSON.stringify({ version: 2, courses, scenarios: s, goal: g, college: u, extra: x })
}

async function through(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new Uint8Array(await new Blob(chunks).arrayBuffer())
    size += value.length
    if (size > MAX_BYTES) {
      await reader.cancel()
      throw new Error('too big')
    }
    chunks.push(value)
  }
}

const toText = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const toBytes = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))

export async function encodeTransfer(data: AppData): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(data)))
  if (typeof CompressionStream === 'undefined') return PLAIN + toText(bytes)
  return DEFLATED + toText(await through(bytes, new CompressionStream('deflate-raw')))
}

export async function decodeTransfer(text: string): Promise<ReturnType<typeof parseData>> {
  try {
    const bytes = toBytes(text.slice(1))
    if (text[0] !== DEFLATED && text[0] !== PLAIN) throw new Error('unknown')
    const plain = text[0] === PLAIN ? bytes : await through(bytes, new DecompressionStream('deflate-raw'))
    return parseData(unpack(new TextDecoder('utf-8', { fatal: true }).decode(plain)))
  } catch {
    return { ok: false, reason: '링크가 잘렸거나 이 브라우저가 읽을 수 없는 모양이에요.' }
  }
}

/** 주소의 # 뒤나 붙여 넣은 글에서 옮기기 값을 꺼낸다. 없으면 null */
export const transferIn = (text: string): string | null => new RegExp(`#${NAME}=([\\w-]+)`).exec(text)?.[1] ?? null

export const transferLink = (site: string, payload: string): string => `${site}#${NAME}=${payload}`
