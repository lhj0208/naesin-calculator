import { isGraded } from './average'
import { CUTS9, gradeFromRank } from './rankGrade'
import type { Course } from './types'

/**
 * 9등급 환산값. 5등급 평균은 그냥 number로 다루고, 9등급 값은 늘 범위로 다뤄 둘을 섞어 쓰지 못하게 한다.
 * 석차 기준처럼 값이 하나면 low와 high가 같다.
 */
export interface Nine {
  low: number
  high: number
}

/** 부산교육청 2026-09-04. 5등급 평균, 상위 %, 9등급. 98개교 15,978명의 세 학기, 학점 반영 */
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

/** 경기진학지도협의회 2026-09-22. 5등급 평균, 9등급. 106개교 26,511명의 세 학기, 국영수사과, 학점 미반영. 재인용으로 확인한 줄만 있다 */
const GYEONGGI: readonly (readonly [avg: number, nine: number])[] = [
  [1, 1.24],
  [1.333, 1.9],
  [1.5, 2.2],
  [1.667, 2.49],
  [1.833, 2.77],
  [2, 3.11],
  [2.167, 3.37],
  [2.333, 3.63],
  [2.5, 3.9],
  [2.667, 4.15],
  [2.833, 4.41],
  [3, 4.72],
  [3.5, 5.43],
  [4, 6.21],
  [4.5, 6.93],
]

/** 표의 from번째 값이 x일 때 to번째 값. 줄 사이는 직선으로 잇고, 표 밖이면 null */
function lookup(table: readonly (readonly number[])[], x: number, from: number, to: number): number | null {
  const i = table.findIndex(row => x <= row[from])
  if (i === -1 || x < table[0][from]) return null
  const high = table[i]
  if (x === high[from]) return high[to]
  const low = table[i - 1]
  return low[to] + ((high[to] - low[to]) * (x - low[from])) / (high[from] - low[from])
}

/** 이보다 작은 컷은 두 자료를 모두 써서 비교할 수 없다. 전 과목 1등급이어도 이 값까지만 나온다 */
export const NINE_TABLE_MIN = Math.max(BUSAN[0][2], GYEONGGI[0][1])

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

/** 5등급 평균을 두 자료의 환산표에 넣는다. busanOnly면 경기 자료의 범위를 벗어나 부산 값만 있다 */
export function nineByAverage(avg: number | null): (Nine & { busanOnly: boolean }) | null {
  const busan = avg === null ? null : lookup(BUSAN, avg, 0, 2)
  if (avg === null || busan === null) return null
  const gyeonggi = lookup(GYEONGGI, avg, 0, 1)
  if (gyeonggi === null) return { low: busan, high: busan, busanOnly: true }
  return { low: Math.min(gyeonggi, busan), high: Math.max(gyeonggi, busan), busanOnly: false }
}

/** 9등급제 컷에 해당하는 5등급 평균의 범위. 두 자료에 모두 있는 컷만 바꾼다 */
export function fiveByNine(cut: number): { low: number; high: number } | null {
  const [busan, gyeonggi] = [lookup(BUSAN, cut, 2, 0), lookup(GYEONGGI, cut, 1, 0)]
  if (busan === null || gyeonggi === null) return null
  return { low: Math.min(busan, gyeonggi), high: Math.max(busan, gyeonggi) }
}

/** 이 5등급 평균까지 받은 학생이 상위 몇 %인지. 부산 자료의 분포다 */
export const topPercent = (avg: number): number | null => lookup(BUSAN, avg, 0, 1)
