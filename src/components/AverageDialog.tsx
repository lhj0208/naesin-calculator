import { useState, type Dispatch } from 'react'
import { average, isGraded } from '../lib/average'
import { criterionAverage, included } from '../lib/criteria'
import { explainAverage } from '../lib/explain'
import { formatAverage } from '../lib/format'
import type { AppData, Criterion } from '../lib/types'
import { isHistory, type Action } from '../state'
import { CriterionForm } from './CriterionForm'
import { Modal } from './Modal'

interface Props {
  open: boolean
  onClose(): void
  data: AppData
  dispatch: Dispatch<Action>
}

function describe({ groups, weights }: Criterion, missingYears: number[]): string {
  const parts = [groups?.join(', ') ?? '전 과목', ...(weights ? [`학년 비율 ${weights.join(':')}`] : [])]
  return parts.join(', ') + (missingYears.length > 0 ? ` (성적이 없는 ${missingYears.join('·')}학년은 빼고 계산)` : '')
}

/** 전 과목 평균이 나온 식과, 학교 값과 다를 때 볼 것 */
export function AverageDialog({ open, onClose, data, dispatch }: Props) {
  const { courses, extra } = data
  const [editing, setEditing] = useState<Criterion | null>(null)
  const compared = included(courses, extra.courses)
  const left = courses.filter(c => !compared.includes(c) && isGraded(c))
  const history = courses.filter(isHistory)
  const isHistoryOut = history.length > 0 && history.every(c => extra.courses[c.id]?.excluded)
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
            {left.length > 0 && (
              <div>
                <dt>내가 뺀 과목 (비교용)</dt>
                <dd>{left.map(c => c.name || '이름 없는 과목').join(', ')}</dd>
              </div>
            )}
          </dl>
          <p className="lead">4학점 과목 하나가 한 등급 오르면 평균이 {why.step} 좋아져요.</p>

          <h3>몇 과목을 빼고 비교하기</h3>
          <p>
            전 과목 <b>{why.rounded}</b>
            {left.length > 0 && (
              <>
                {' / '}내가 뺀 과목 제외 <b>{formatAverage(average(compared))}</b>
              </>
            )}
          </p>
          {history.length > 0 && (
            <button
              type="button"
              className="toggle"
              aria-pressed={isHistoryOut}
              onClick={() => dispatch({ type: 'excludeHistory', excluded: !isHistoryOut })}
            >
              한국사 빼기
            </button>
          )}
          <p className="lead">다른 과목은 성적 탭에서 과목을 눌러 뺄 수 있어요. 목표, 9등급 환산, 대학 비교는 늘 원래 성적으로 계산해요.</p>

          <h3>내 기준</h3>
          {extra.criteria.length > 0 && (
            <ul className="criteria">
              {extra.criteria.map(c => {
                const { value, missingYears } = criterionAverage(compared, c)
                return (
                  <li key={c.id}>
                    <button type="button" className="text" aria-label={`${c.name || '이름 없는 기준'} 고치기`} onClick={() => setEditing(c)}>
                      <b>{c.name || '이름 없는 기준'}</b>
                      <small>{describe(c, missingYears)}</small>
                    </button>
                    <strong>{formatAverage(value)}</strong>
                  </li>
                )
              })}
            </ul>
          )}
          {editing ? (
            <CriterionForm
              key={editing.id}
              criterion={editing}
              onSave={criterion => {
                dispatch({ type: 'saveCriterion', criterion })
                setEditing(null)
              }}
              onCancel={() => setEditing(null)}
              onRemove={
                extra.criteria.some(c => c.id === editing.id)
                  ? () => {
                      dispatch({ type: 'removeCriterion', id: editing.id })
                      setEditing(null)
                    }
                  : null
              }
            />
          ) : (
            <button
              type="button"
              className="add"
              onClick={() => setEditing({ id: crypto.randomUUID(), name: '', groups: ['국어', '영어', '수학', '과학'], weights: null })}
            >
              내 기준 만들기
            </button>
          )}
          <p className="lead">교과와 학년 비율을 골라 이름을 붙여요. 내가 뺀 과목은 여기에서도 빠져요.</p>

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
