import { explainAverage } from '../lib/explain'
import type { Course } from '../lib/types'
import { Modal } from './Modal'

interface Props {
  open: boolean
  onClose(): void
  courses: Course[]
}

/** 전 과목 평균이 나온 식과, 학교 값과 다를 때 볼 것 */
export function AverageDialog({ open, onClose, courses }: Props) {
  const why = explainAverage(courses)
  return (
    <Modal open={open} title="평균 계산 과정" onClose={onClose}>
      {why && (
        <>
          <p className="formula">
            {why.points} ÷ {why.credits} = {why.exact} → <b>{why.rounded}</b>
          </p>
          <p className="lead">학점×등급을 모두 더한 값을 학점 합으로 나눴어요.</p>
          <dl className="facts">
            <div>
              <dt>쓴 과목</dt>
              <dd>
                {why.used}개, {why.credits}학점
              </dd>
            </div>
            <div>
              <dt>뺀 과목: 석차등급 없음</dt>
              <dd>{why.none}개</dd>
            </div>
            <div>
              <dt>뺀 과목: 아직 안 넣음</dt>
              <dd>{why.blank}개</dd>
            </div>
          </dl>
          <p className="lead">4학점 과목 하나가 한 등급 오르면 평균이 {why.step} 좋아져요.</p>
          <details>
            <summary>학교 값과 다를 때 볼 것</summary>
            <ul className="checks">
              <li>과목마다 학점이 맞는지</li>
              <li>빠진 과목이나 두 번 넣은 과목이 없는지</li>
              <li>학교가 몇째 자리에서 반올림했는지. 여기서는 셋째 자리에서 반올림해요</li>
              <li>학교가 전 과목이 아니라 일부 교과만 계산했는지</li>
            </ul>
          </details>
        </>
      )}
    </Modal>
  )
}
