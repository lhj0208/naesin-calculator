import type { Dispatch } from 'react'
import { formatAverage } from '../lib/format'
import { solveGoal, type Solved } from '../lib/goal'
import { parseInteger, parseTarget } from '../lib/storage'
import type { AppData, GoalUntil } from '../lib/types'
import type { Action } from '../state'
import { Info } from './Info'
import { NumberField } from './NumberField'

const UNTILS: [GoalUntil, string][] = [
  ['3-1', '수시 (3-1까지)'],
  ['3-2', '3-2까지'],
]

const parseCredits = (text: string) => parseInteger(text, 0)

function Result({ result, remaining, best }: Solved) {
  if (result === null) return <p className="empty">목표 평균을 넣으면 남은 학점에서 받아야 할 평균을 계산해요.</p>
  switch (result.kind) {
    case 'noRemaining':
      return <p className="answer word">남은 학점이 없어요</p>
    case 'impossible':
      return (
        <>
          <p className="answer word">달성 불가</p>
          <p>
            남은 {remaining}학점이 모두 1등급이면 <b>{formatAverage(best)}</b>. 가능한 가장 좋은 평균이에요.
          </p>
        </>
      )
    case 'secured':
      return (
        <>
          <p className="answer word">이미 확보</p>
          <p>남은 학점을 모두 5등급으로 받아도 목표를 지켜요.</p>
        </>
      )
    case 'ok':
      return (
        <>
          <p className="answer">{formatAverage(result.value)}</p>
          <p>남은 학점에서 받아야 하는 평균 등급이에요.</p>
        </>
      )
  }
}

export function GoalPanel({ data, dispatch }: { data: AppData; dispatch: Dispatch<Action> }) {
  const { courses, goal, extra } = data
  const { until, credits31, credits32 } = extra.goal
  const solved = solveGoal(courses, goal, extra.goal)
  const { early, s31, s32, wholeYear, missing } = solved
  const isFull = until === '3-2'
  const oldCredits = credits31 === null && credits32 === null ? goal.thirdYearCredits : null
  const terms: [string, number][] = [
    ['1·2학년 남은 학점', early],
    ...(wholeYear !== null
      ? [['3학년 남은 학점', solved.remaining - early] satisfies [string, number]]
      : [['3-1 남은 학점', s31] satisfies [string, number], ...(isFull ? [['3-2 남은 학점', s32] satisfies [string, number]] : [])]),
  ]
  return (
    <section className="goal" aria-labelledby="goal-title">
      <div className="head start">
        <h2 id="goal-title">목표 평균</h2>
        <Info label="목표 평균">
          <p className="popover-title">목표 평균</p>
          <p>
            수시는 대부분 3학년 1학기까지의 성적을 봐요. 졸업생이거나 정시를 준비하면 3-2까지로 바꿔 보세요. 대학마다 다르니 모집요강을
            확인하세요.
          </p>
          <p>전 과목 평균이 목표에 닿으려면 남은 학점에서 받아야 하는 평균 등급을 계산해요.</p>
          <p>1·2학년 남은 학점은 성적 탭에서 아직 등급을 넣지 않은 과목의 학점 합이에요.</p>
          <p>3-1과 3-2 예상 학점에는 그 학기 전체 학점을 적되, 등급이 나오지 않는 과목은 빼 주세요.</p>
        </Info>
      </div>
      <div className="segmented until" role="group" aria-label="목표 기준">
        {UNTILS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={until === value}
            onClick={() => dispatch({ type: 'setGoalPlan', patch: { until: value } })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="goal-inputs">
        <NumberField
          label="목표 평균"
          hint="1부터 5 사이"
          decimal
          nullable
          value={goal.target}
          parse={parseTarget}
          onCommit={target => dispatch({ type: 'setGoal', patch: { target } })}
        />
        <NumberField
          label="3-1 예상 학점"
          hint="등급 없는 과목은 빼고"
          nullable
          value={credits31}
          parse={parseCredits}
          onCommit={next => dispatch({ type: 'setGoalPlan', patch: { credits31: next } })}
        />
        {isFull && (
          <NumberField
            label="3-2 예상 학점"
            hint="등급 없는 과목은 빼고"
            nullable
            value={credits32}
            parse={parseCredits}
            onCommit={next => dispatch({ type: 'setGoalPlan', patch: { credits32: next } })}
          />
        )}
      </div>
      <div className="goal-result" aria-live="polite">
        <Result {...solved} />
        <dl>
          {terms.map(([label, credits]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{credits}</dd>
            </div>
          ))}
        </dl>
        {missing.includes('3-1') && <p className="missing">3-1이 빠진 계산이에요. 3-1 예상 학점을 적어 주세요.</p>}
        {missing.includes('3-2') && <p className="missing">3-2 성적이 아직 없어요. 3-2 예상 학점을 적으면 함께 계산해요.</p>}
        {oldCredits !== null && (
          <p className="old-credits">
            {isFull
              ? `예전에 적은 3학년 전체 ${oldCredits}학점으로 계산했어요. 3-1과 3-2를 나눠 적으면 그 값을 써요.`
              : `예전에 적은 ${oldCredits}학점은 3학년 전체 값이라 여기에는 쓰지 않았어요.`}
          </p>
        )}
      </div>
    </section>
  )
}
