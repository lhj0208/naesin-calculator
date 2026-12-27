import { useState, type Dispatch } from 'react'
import { createExamPlan, finalScores, type FinalResult, type FinalRow } from '../lib/finalScore'
import { browserStorage, readView } from '../lib/prefs'
import { examCourse, startSemester } from '../lib/semester'
import { parseScore } from '../lib/storage'
import type { AppData, ExamPlan } from '../lib/types'
import type { Action } from '../state'
import { NumberField } from './NumberField'

const point = (n: number) => `${n.toFixed(1)}점`

function need(row: FinalRow): string {
  if (row.kind === 'secured') return '이미 확보'
  return row.kind === 'need' ? point(row.score) : `만점이어도 최종 ${point(Math.floor(row.best * 10 + 1e-6) / 10)}`
}

function message(result: Exclude<FinalResult, { kind: 'ok' }>): string {
  switch (result.kind) {
    case 'blank':
      return '비율, 받은 점수, 만점을 모두 넣으면 필요한 점수가 나와요.'
    case 'tooHigh':
      return '받은 점수가 만점보다 커요.'
    case 'weights':
      return result.gap > 0 ? `비율에서 ${result.gap}%가 비었어요. 합이 100%여야 계산해요.` : `비율이 ${-result.gap}% 넘쳤어요. 합이 100%여야 계산해요.`
  }
}

/** 기말고사에서 몇 점을 받아야 성취도 A, B, C, D가 되는지. 석차등급은 예측하지 않는다 */
export function FinalPanel({ data, dispatch }: { data: AppData; dispatch: Dispatch<Action> }) {
  const { courses, extra } = data
  const [chosen, setChosen] = useState<string | null>(null)
  const semester = startSemester(courses, readView(browserStorage()).semester)
  const course = courses.find(c => c.id === chosen) ?? examCourse(courses, semester)
  const plan = (course && extra.exams[course.id]) ?? createExamPlan()
  const result = finalScores(plan)

  const save = (patch: Partial<ExamPlan>) => {
    if (!course) return
    setChosen(course.id)
    dispatch({ type: 'setExamPlan', id: course.id, plan: { ...plan, ...patch } })
  }
  const savePart = (index: number, patch: Partial<ExamPlan['parts'][number]>) =>
    save({ parts: plan.parts.map((p, i) => (i === index ? { ...p, ...patch } : p)) })

  return (
    <details className="final">
      <summary>
        <b>기말 필요 점수</b> <small>성취도마다 기말에서 몇 점이 필요한지 봐요</small>
      </summary>
      {!course ? (
        <p className="empty">성적 탭에서 과목을 추가하면 계산할 수 있어요.</p>
      ) : (
        <>
          <label className="field final-course">
            <span>과목</span>
            <select value={course.id} onChange={e => setChosen(e.target.value)}>
              {courses.map(c => (
                <option key={c.id} value={c.id}>
                  {c.semester} {c.name || '이름 없는 과목'}
                </option>
              ))}
            </select>
          </label>
          {/* 과목을 바꾸면 치던 글자가 섞이지 않게 칸만 새로 그린다. 과목 고르기는 초점을 지키게 밖에 둔다 */}
          <div className="final-body" key={course.id}>
            <div>
              {plan.parts.map((part, i) => (
                <fieldset key={i} className="part">
                  <legend className="visually-hidden">{part.name || `평가 ${i + 1}`}</legend>
                  <label className="field">
                    <span>평가</span>
                    <input type="text" value={part.name} onChange={e => savePart(i, { name: e.target.value })} />
                  </label>
                  <NumberField label="비율 %" decimal nullable value={part.weight} parse={parseScore} onCommit={weight => savePart(i, { weight })} />
                  <NumberField label="받은 점수" decimal nullable value={part.score} parse={parseScore} onCommit={score => savePart(i, { score })} />
                  <NumberField label="만점" decimal nullable value={part.max} parse={parseScore} onCommit={max => savePart(i, { max })} />
                  <button
                    type="button"
                    className="text danger"
                    aria-label={`${part.name || `평가 ${i + 1}`} 빼기`}
                    onClick={() => save({ parts: plan.parts.filter((_, k) => k !== i) })}
                  >
                    빼기
                  </button>
                </fieldset>
              ))}
              <fieldset className="part">
                <legend className="visually-hidden">기말고사</legend>
                <p className="part-name">기말고사</p>
                <NumberField label="비율 %" decimal nullable value={plan.final.weight} parse={parseScore} onCommit={weight => save({ final: { ...plan.final, weight } })} />
                <NumberField label="만점" decimal nullable value={plan.final.max} parse={parseScore} onCommit={max => save({ final: { ...plan.final, max } })} />
              </fieldset>
              <button type="button" className="text" onClick={() => save({ parts: [...plan.parts, { name: '', weight: null, max: 100, score: null }] })}>
                + 평가 추가
              </button>
            </div>
            <div>
              <p aria-live="polite">
                {result.kind === 'ok' ? (
                  <>
                    지금까지 확보한 점수 <b>{point(Math.floor(result.secured * 10 + 1e-6) / 10)}</b>
                  </>
                ) : (
                  message(result)
                )}
              </p>
              <table className="need">
                <thead>
                  <tr>
                    <th scope="col">성취도</th>
                    <th scope="col">경계</th>
                    <th scope="col">기말 필요 점수</th>
                  </tr>
                </thead>
                <tbody>
                  {(['A', 'B', 'C', 'D'] as const).map((grade, i) => (
                    <tr key={grade}>
                      <th scope="row">{grade}</th>
                      <td>
                        <NumberField
                          label={`${grade} 경계 점수`}
                          decimal
                          value={plan.cuts[i]}
                          parse={parseScore}
                          onCommit={cut => cut !== null && save({ cuts: plan.cuts.with(i, cut) as ExamPlan['cuts'] })}
                        />
                      </td>
                      <td>
                        <b>{result.kind === 'ok' ? need(result.rows[i]) : '–'}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="lead">
                석차등급은 다른 학생의 점수에 달려 있어 예측하지 않아요. 경계 점수는 학교가 과목마다 다르게 정할 수 있어요.
              </p>
            </div>
          </div>
        </>
      )}
    </details>
  )
}
