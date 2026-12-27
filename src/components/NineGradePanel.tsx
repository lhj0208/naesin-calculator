import { nineText, overallNine, rankNote } from '../lib/college/basis'
import { formatAverage, formatRange } from '../lib/format'
import { comparisonNine, nineByRank, positionNine, TABLES } from '../lib/nineGrade'
import type { College, Course } from '../lib/types'

export function NineGradePanel({ courses, setting }: { courses: Course[]; setting: College['basis'] }) {
  const byRank = nineByRank(courses)
  const position = positionNine(courses)
  const comparison = comparisonNine(courses)
  const note = rankNote(courses, setting)
  const used = [...new Set([...(position?.tables ?? []), ...(comparison?.tables ?? [])])]
  return (
    <>
      <p className="popover-title">9등급 환산</p>
      <p>공식 환산이 아닌 참고값이에요. 실제 학생 성적에서 같은 상위 %끼리 짝지은 표로 구했고, 실력이 같다는 뜻은 아니에요.</p>
      {note !== null && <p>{note}.</p>}
      <div className="methods">
        <div>
          <h3>지금 위치</h3>
          <p className="converted">{nineText(overallNine(courses, 'average'))}</p>
          {position && (
            <p>
              {position.semesters}개 학기 성적에 맞는 {position.tables.map(id => TABLES[id].name).join(', ')} 자료예요.
              {position.semesters === 1 && ' 한 학기만으로는 실제보다 좋게 나올 수 있어요.'}
              {position.isTop && ' 전 과목 1등급은 표의 맨 끝 묶음이라 "이내"로 적어요.'}
            </p>
          )}
        </div>
        <div>
          <h3>입결과 견줄 때</h3>
          <p className="converted">{comparison ? formatRange(comparison) : '–'}</p>
          <p>3학년 1학기까지 지금 평균을 유지했을 때의 값이에요. 대학 탭의 비교와 9등급제 목표에 써요.</p>
        </div>
        <div>
          <h3>석차 기준</h3>
          <p className="converted">{formatAverage(byRank.average)}</p>
          <p>
            {byRank.used === 0
              ? '석차와 수강자 수를 넣으면 추정 없이 9등급제 비율로 다시 계산해요.'
              : `${byRank.used}과목의 석차에 9등급제 비율을 적용해 다시 계산했어요.`}
          </p>
          {byRank.excluded > 0 && <p>석차가 없거나 잘못된 {byRank.excluded}과목 제외</p>}
        </div>
        <div>
          <h3>알아 둘 점</h3>
          <p>평균이 같아도 과목 석차에 따라 0.2쯤 다를 수 있어요.</p>
          <p>자료마다 기준이 달라 부산은 전 과목 학점 가중평균, 경기는 국영수사과 단순평균을 넣어요.</p>
        </div>
      </div>
      {used.map(id => (
        <p key={id} className="source">
          {TABLES[id].source}
        </p>
      ))}
      <p className="source">상위 몇 %는 부산교육청(2026-09-04) 자료의 분포예요.</p>
    </>
  )
}
