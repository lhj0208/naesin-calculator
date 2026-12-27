import { average } from '../lib/average'
import { rankNote } from '../lib/college/basis'
import { formatAverage, formatRange } from '../lib/format'
import { nineByAverage, nineByRank } from '../lib/nineGrade'
import type { College, Course } from '../lib/types'

export function NineGradePanel({ courses, setting }: { courses: Course[]; setting: College['basis'] }) {
  const byRank = nineByRank(courses)
  const byAverage = nineByAverage(average(courses))
  const note = rankNote(courses, setting)
  return (
    <>
      <p className="popover-title">9등급 환산</p>
      {note !== null && <p>{note}.</p>}
      <div className="methods">
        <div>
          <h3>평균 기준</h3>
          <p className="converted">{byAverage ? formatRange(byAverage) : '–'}</p>
          <p className="reference">공식 환산이 아닌 참고값</p>
          <p>
            전 과목 평균을 두 자료의 환산표에 넣은 범위예요. 같은 백분위끼리 짝지은 값이라 실력이 같다는 뜻은 아니에요.
            {byAverage?.busanOnly && ' 평균이 4.50을 넘으면 부산 자료 하나로만 구해요.'}
          </p>
          <p className="source">
            부산교육청(2026-09-04): 98개교 15,978명의 세 학기, 학점 반영. 상위 몇 %도 이 자료예요.
          </p>
          <p className="source">
            경기진학지도협의회(2026-09-22, 블로그 재인용): 106개교 26,511명의 세 학기, 국영수사과, 학점 미반영.
          </p>
        </div>
        <div>
          <h3>석차 기준</h3>
          <p className="converted">{formatAverage(byRank.average)}</p>
          <p className="reference">공식 환산이 아닌 참고값</p>
          <p>
            {byRank.used === 0
              ? '석차와 수강자 수를 넣은 과목이 있어야 계산해요.'
              : `${byRank.used}과목의 석차로 9등급을 구해 학점으로 가중평균했어요.`}
          </p>
          {byRank.excluded > 0 && <p>석차가 없거나 잘못된 {byRank.excluded}과목 제외</p>}
        </div>
      </div>
    </>
  )
}
