import { useState, type Dispatch } from 'react'
import { average } from '../../lib/average'
import { formatAverage, particle } from '../../lib/format'
import { goalTarget } from '../../lib/goal'
import { axisFor, groupRanges, NEAR, ranges, rangesCsv, rangeText, type GradeRange } from '../../lib/college/ranges'
import type { AppData } from '../../lib/types'
import type { Action } from '../../state'
import { Info } from '../Info'
import { Modal } from '../Modal'

type Which = 'now' | 'goal'

/** 내 평균을 대학마다의 교과전형 범위와 견준다 */
export function RangeView({ data, dispatch }: { data: AppData; dispatch: Dispatch<Action> }) {
  const now = average(data.courses)
  const { target } = goalTarget(data.goal, data.extra.goal)
  const [chosen, setChosen] = useState<Which>('now')
  const [showingTable, setShowingTable] = useState(false)
  const [message, setMessage] = useState('')
  const which = chosen === 'goal' && target !== null ? 'goal' : 'now'
  const mine = which === 'goal' ? target : now
  const axis = axisFor(mine)
  const groups = mine === null ? null : groupRanges(mine)
  const added = new Set(data.college.list.map(e => e.universityId))

  const list = (items: GradeRange[]) => (
    <>
      <div className="range-axis" aria-hidden="true">
        <span>{axis.min}등급</span>
        <span>{axis.max}등급</span>
      </div>
      <ul className="ranges">
        {items.map(item => {
          const isAdded = added.has(item.universityId)
          return (
            <li key={item.name}>
              <button
                type="button"
                aria-label={`${item.name} ${rangeText(item)}, ${isAdded ? '내 목록에 있음' : '내 목록에 추가'}`}
                onClick={() => {
                  if (!isAdded) dispatch({ type: 'addUniversity', universityId: item.universityId })
                  setMessage(isAdded ? `${item.name}: 이미 내 목록에 있어요.` : `${item.name}: 내 목록에 추가했어요.`)
                }}
              >
                <span className="range-name">
                  <b>{item.name}</b>
                  {isAdded && <small>내 목록</small>}
                </span>
                <span className="range-track">
                  <i
                    className={groups?.inside.includes(item) ? 'inside' : undefined}
                    style={{ left: `${axis.percent(item.low)}%`, width: `${axis.percent(item.high) - axis.percent(item.low)}%` }}
                  />
                  {mine !== null && <u style={{ left: `${axis.percent(mine)}%` }} />}
                </span>
                <span className="range-text">{rangeText(item)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )

  const fold = (title: string, items: GradeRange[]) =>
    items.length > 0 && (
      <details className="range-more">
        <summary>
          {title} {items.length}곳
        </summary>
        {list(items)}
      </details>
    )

  const download = () => {
    const url = URL.createObjectURL(new Blob([rangesCsv()], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'naesin-university-ranges.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <section aria-labelledby="ranges-title">
      <div className="head start">
        <h3 id="ranges-title">{which === 'goal' ? '목표를 이루면 볼 만한 대학' : '지금 내신으로 볼 만한 대학'}</h3>
        <Info label="볼 만한 대학">
          <p className="popover-title">어떻게 정하나요?</p>
          <p>
            {ranges.academicYear}학년도 교과전형 입결을 5등급제로 바꾼 예측이에요. 막대는 {ranges.basis}예요. 1.16~1.43이면 가장 높은 학과가 1.16,
            가장 낮은 학과가 1.43쯤이라는 뜻이에요.
          </p>
          <p>내 전 과목 평균이 막대 안에 있으면 그 성적대의 학과가 있다는 뜻이에요. 합격을 뜻하지 않고, 수능 최저와 서류는 빠져 있어요.</p>
          <p>5등급제의 실제 입결은 2028학년도 입시가 끝나야 나와요.</p>
          <p className="source">
            출처: {ranges.source} ({ranges.checkedAt})
          </p>
        </Info>
      </div>
      <div className="range-tools">
        {now !== null && (
          <div className="segmented" role="group" aria-label="견줄 평균">
            <button type="button" aria-pressed={which === 'now'} onClick={() => setChosen('now')}>
              지금 {formatAverage(now)}
            </button>
            <button type="button" aria-pressed={which === 'goal'} disabled={target === null} onClick={() => setChosen('goal')}>
              목표 {formatAverage(target)}
            </button>
          </div>
        )}
        <button type="button" className="text" aria-haspopup="dialog" onClick={() => setShowingTable(true)}>
          표로 보기
        </button>
      </div>
      <p className="lead">{mine === null ? '성적을 넣으면 내 평균을 점선으로 보여 줘요.' : '점선이 내 평균이에요. 대학을 누르면 내 목록에 더해요.'}</p>
      <p className="message" role="status">
        {message}
      </p>

      {groups === null ? (
        list(ranges.items)
      ) : (
        <>
          <h4>
            내 평균이 범위 안에 있는 곳 <small>{groups.inside.length}곳</small>
          </h4>
          {groups.inside.length > 0 ? list(groups.inside) : <p className="empty">범위 안에 있는 대학이 없어요.</p>}
          {groups.near.length > 0 && (
            <>
              <h4>
                조금 더 올리면 닿는 곳 <small>{NEAR} 안쪽 {groups.near.length}곳</small>
              </h4>
              {list(groups.near)}
            </>
          )}
          {fold('더 높은 곳', groups.higher)}
          {fold('범위보다 여유 있는 곳', groups.lower)}
        </>
      )}

      <Modal open={showingTable} title="대학별 5등급 범위" onClose={() => setShowingTable(false)}>
        <p className="lead">
          {ranges.academicYear}학년도 교과전형 입결을 바꾼 예측이에요. {ranges.basis}.
        </p>
        <button type="button" onClick={download}>
          엑셀로 받기 (CSV)
        </button>
        {groups && <p className="lead">색칠한 곳은 {which === 'goal' ? '목표' : '지금'} 평균 {particle(formatAverage(mine), '이/가')} 들어가는 대학이에요.</p>}
        <table className="range-table">
          <thead>
            <tr>
              <th scope="col">대학</th>
              <th scope="col">5등급 범위</th>
            </tr>
          </thead>
          <tbody>
            {ranges.items.map(item => (
              <tr key={item.name} className={groups?.inside.includes(item) ? 'inside' : undefined}>
                <th scope="row">{item.name}</th>
                <td>{rangeText(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>
    </section>
  )
}
