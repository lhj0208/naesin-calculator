import { average, SETS, type SetId } from '../lib/average'
import { breakdown } from '../lib/breakdown'
import { today } from '../lib/browser'
import { formatAverage } from '../lib/format'
import type { Course } from '../lib/types'

const OTHERS: SetId[] = ['kem', 'kems', 'ms']

/** 1등급이 왼쪽 끝, 5등급이 오른쪽 끝인 눈금 위의 위치 */
const position = (value: number) => `${((value - 1) / 4) * 100}%`

export function Ruler({ value, numbered = false }: { value: number | null; numbered?: boolean }) {
  return (
    <span className={numbered ? 'ruler numbered' : 'ruler'} aria-hidden="true">
      {[1, 2, 3, 4, 5].map(n => (
        <i key={n} style={{ left: position(n) }}>
          {numbered && <span>{n}</span>}
        </i>
      ))}
      {value !== null && <b style={{ left: position(value) }} />}
    </span>
  )
}

/** 이미지로 저장하는 요약. 화면 밖에 그려 둔다 */
export function Summary({ courses }: { courses: Course[] }) {
  const all = average(courses)
  const semesters = breakdown(courses, 'semester').filter(s => s.value !== null)
  return (
    <section id="summary" aria-labelledby="summary-title">
      <div className="headline">
        <h2 id="summary-title">전 과목 평균</h2>
        {all === null ? (
          <p className="no-average">
            성적을 입력하면 평균이 나와요
          </p>
        ) : (
          <p className="big">{formatAverage(all)}</p>
        )}
        <Ruler value={all} numbered />
        <p className="summary-date">{today()} 기준, 5등급제 학점 가중평균</p>
      </div>
      <dl>
        {OTHERS.map(set => {
          const value = average(courses, set)
          return (
            <div key={set}>
              <dt>{SETS[set].label}</dt>
              <dd>{formatAverage(value)}</dd>
              <Ruler value={value} />
            </div>
          )
        })}
      </dl>
      {semesters.length > 0 && (
        <dl className="summary-semesters">
          {semesters.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{formatAverage(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
