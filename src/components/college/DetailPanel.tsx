import { useEffect, useLayoutEffect, useRef, type Dispatch } from 'react'
import { fiveByNine, NINE_TABLE_MIN } from '../../lib/nineGrade'
import { COMFORTABLE_MAX, SIMILAR_MAX } from '../../lib/college/criteria'
import { admissions, type Track } from '../../lib/college/data'
import { fiveCutText, type FiveCut } from '../../lib/college/fiveCut'
import type { Item } from '../../lib/college/list'
import { evaluateMinimum } from '../../lib/college/minimum'
import { rangeOf, rangeText } from '../../lib/college/ranges'
import { cutToGoal } from '../../lib/college/toGoal'
import { subjectsText, viewItem, type TrackView } from '../../lib/college/view'
import { formatAverage, formatDiff, formatRange, particle } from '../../lib/format'
import type { AppData } from '../../lib/types'
import type { Action } from '../../state'
import { useMinWidth } from '../../useMinWidth'
import type { Confirmation } from '../ConfirmDialog'
import { Badge } from './Badge'
import { parseTarget } from '../../lib/storage'
import { NumberField } from '../NumberField'
import { CustomFields } from './CustomFields'
import { Scale } from './Scale'

interface Props {
  item: Item
  data: AppData
  dispatch: Dispatch<Action>
  confirm(confirmation: Confirmation): void
  onClose(): void
  /** 목표 탭을 연다 */
  onGoal(): void
}

const FROM: Record<FiveCut['from'], string> = {
  mine: '내가 넣은 값',
  table: '대학 전체의 교과전형 범위',
  converted: '9등급 컷을 두 자료로 바꾼 값',
}

/** 노트북에서는 목록 옆에, 핸드폰에서는 목록을 덮고 아래에서 열린다 */
export function DetailPanel({ item, data, dispatch, confirm, onClose, onGoal }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const isWide = useMinWidth(48)
  const view = viewItem(item, data)
  const whole = item.type === '교과' ? rangeOf(item.universityId) : undefined
  const converted = view.five?.from === 'table' && view.cut.value !== null ? fiveByNine(view.cut.value) : null

  useLayoutEffect(() => {
    const dialog = ref.current
    if (isWide) dialog?.show()
    else dialog?.showModal()
    return () => dialog?.close()
  }, [isWide])

  useEffect(() => {
    title.current?.focus()
    ref.current?.scrollTo(0, 0)
  }, [item.id])

  // 뒤를 막지 않는 창은 브라우저가 Esc로 닫아 주지 않는다
  useEffect(() => {
    if (!isWide) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
      if (document.querySelector('dialog:modal, :popover-open')) return
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isWide, onClose])

  return (
    <dialog
      ref={ref}
      className="detail"
      aria-labelledby="detail-title"
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      onClose={() => {
        // 화면 폭이 바뀌어 다시 연 것이 아니라 브라우저가 닫았을 때
        if (!ref.current?.open) onClose()
      }}
      onClick={e => {
        if (!isWide && e.target === ref.current) onClose()
      }}
    >
      <div className="detail-body" data-detail={item.id}>
        <div className="head">
          <div>
            <small>{subtitle(item, view)}</small>
            <h2 id="detail-title" ref={title} tabIndex={-1}>
              {view.title}
            </h2>
          </div>
          <button type="button" className="text" onClick={onClose}>
            닫기
          </button>
        </div>
        <Scale view={view} />
        <div className="five-cut">
          <p>
            5등급 컷 (예측) <b>{view.five ? `${view.five.from === 'converted' ? '약 ' : ''}${fiveCutText(view.five)}` : '–'}</b>
            <small>{view.five ? FROM[view.five.from] : '바꿀 수 있는 9등급 컷이 없어요'}</small>
            {converted && <small>이 전형의 9등급 컷을 바꾸면 약 {formatRange(converted)}</small>}
            {view.five?.from === 'mine' && whole && <small>대학 전체 {rangeText(whole)}</small>}
          </p>
          <NumberField
            key={item.id}
            label="직접 넣기"
            hint={whole ? '비우면 대학 전체 범위' : '비우면 환산값'}
            decimal
            nullable
            value={data.extra.cuts5[item.id] ?? null}
            parse={parseTarget}
            onCommit={cut => dispatch({ type: 'setCut5', id: item.id, cut })}
          />
        </div>
        <p className="verdict-line">
          <Badge label={view.verdict} />
        </p>
        <Why view={view} isWholeAverage={item.kind === 'custom' || !item.track.subjects?.groups} />
        {item.type === '교과' && (
          <ToGoal
            five={view.five}
            data={data}
            onSend={target => {
              dispatch({ type: 'setGoal', patch: { target } })
              dispatch({ type: 'setGoalPlan', patch: { scale: '5' } })
              onGoal()
            }}
          />
        )}
        {item.kind === 'track' ? (
          <>
            {item.track.subjects?.computable === false && <p className="caution">내 환산값의 과목이 실제 반영 방식과 달라요</p>}
            <TrackFacts track={item.track} view={view} exam={data.college.exam} />
          </>
        ) : (
          <CustomFields universityId={item.universityId} track={item.custom} dispatch={dispatch} confirm={confirm} onRemoved={onClose} />
        )}
      </div>
    </dialog>
  )
}

function subtitle(item: Item, view: TrackView): string {
  if (item.kind === 'custom') return [view.university, item.custom.unit, item.type, '내가 입력함'].filter(Boolean).join(', ')
  const { unit, campus, recruits } = item.track
  return [`${view.university} ${unit}`, campus && `${campus}캠퍼스`, item.type, recruits !== null && `${recruits}명`].filter(Boolean).join(', ')
}

/** 판정한 이유나 판정하지 않은 이유 */
function Why({ view, isWholeAverage }: { view: TrackView; isWholeAverage: boolean }) {
  const { comparison, mine } = view
  const lines: string[] = []
  if (comparison.kind === 'judged') {
    const { low, high, label } = comparison
    const { d } = low
    if (low.d !== high.d) {
      lines.push(`내 환산값에서 70% 컷을 뺀 차이는 자료에 따라 ${formatDiff(low.d)}에서 ${formatDiff(high.d)}까지예요.`)
      if (label === '자료에 따라 다름') lines.push(`자료마다 판정이 달라요: ${low.label.split(' ')[1]}, ${high.label.split(' ')[1]}.`)
    } else
      lines.push(
        d === 0 ? '내 환산값이 70% 컷과 같아요.' : `내 환산값이 70% 컷보다 ${formatAverage(Math.abs(d))} ${d > 0 ? '커요. 컷보다 낮은' : '작아요. 컷보다 높은'} 성적이에요.`,
      )
    lines.push(
      `차이 ${formatDiff(COMFORTABLE_MAX)} 이하 여유, ${formatDiff(SIMILAR_MAX)} 이하 비슷, 그보다 크면 부족. 이 앱이 임의로 정한 참고 기준이에요.`,
    )
  } else if (comparison.why === 'holistic') lines.push('서류와 면접의 영향이 커서 판정하지 않아요.')
  else if (comparison.why === 'averageOnly') lines.push('입결이 평균만 공개돼 판정하지 않아요.')
  else if (comparison.why === 'noResult') lines.push(view.isCustom ? '70% 컷을 넣으면 비교해요.' : '입결을 확인하지 못했어요.')
  else if (comparison.why === 'belowTable')
    lines.push(`평균 기준 환산표는 ${formatAverage(NINE_TABLE_MIN)}부터라 이 컷과 비교할 수 없어요. 석차를 넣거나 석차 기준으로 바꾸면 비교할 수 있어요.`)

  if (mine.kind === 'noGrades') lines.push('반영 교과의 성적을 넣으면 내 환산값이 나와요.')
  if (mine.kind === 'noRanks') lines.push('반영 교과에 석차와 수강자 수를 넣은 과목이 없어요.')
  if (mine.kind === 'ok') {
    const from = isWholeAverage ? '전 과목' : '반영 교과'
    lines.push(`내 환산값은 ${from}${mine.excluded > 0 ? ` 중 석차가 없는 ${mine.excluded}과목을 빼고` : '으로'} 구했어요.`.replace('교과으로', '교과로'))
    if (view.basis === 'average') lines.push('3학년 1학기까지 지금 평균을 유지했을 때의 비교예요. 지금 위치를 나타내는 홈의 9등급과는 다를 수 있어요.')
  }

  return (
    <div className="why">
      {lines.map(line => (
        <p key={line}>{line}</p>
      ))}
    </div>
  )
}

function ToGoal({ five, data, onSend }: { five: TrackView['five']; data: AppData; onSend(target: number): void }) {
  const goal = cutToGoal(five, data)
  if (goal === null) return null
  const { target, solved } = goal
  const { result, remaining, best, missing } = solved
  const until = data.extra.goal.until === '3-1' ? '수시(3-1까지)' : '3-2까지'
  return (
    <section className="to-goal">
      <h3>이 컷에 맞추려면</h3>
      <p>
        {until} 기준으로{' '}
        {result?.kind === 'ok' && (
          <>
            {particle(formatAverage(target), '이/가')} 되려면 남은 {remaining}학점에서 평균 <b>{particle(formatAverage(result.value), '이/가')}</b> 필요해요.
          </>
        )}
        {result?.kind === 'impossible' && (
          <>
            {particle(formatAverage(target), '은/는')} <b>달성 불가</b>예요. 가능한 가장 좋은 평균은 <b>{particle(formatAverage(best), '이에요/예요')}</b>.
          </>
        )}
        {result?.kind === 'secured' && <>남은 학점이 모두 5등급이어도 {formatAverage(target)} 안에 들어요.</>}
        {result?.kind === 'noRemaining' && '남은 학점이 없어요.'}
      </p>
      {missing.length > 0 && <p>{missing.join(', ')} 예상 학점이 빠져 있어요. 목표 탭에서 적어 주세요.</p>}
      <button type="button" onClick={() => onSend(target)}>
        목표 평균 {particle(formatAverage(target), '로/으로')} 보내기
      </button>
      <small>전 과목 평균으로 계산해서, 반영 교과만 볼 때와 다를 수 있어요.</small>
    </section>
  )
}

function SourceLink({ id, page }: { id: string; page: number | null }) {
  const source = admissions.sources[id]
  return (
    <p>
      <a href={source.url} target="_blank" rel="noreferrer">
        {source.title}
      </a>
      <small>
        {source.publisher}, {source.academicYear}학년도, {page !== null && `PDF ${page}쪽, `}
        {source.checkedAt} 확인
      </small>
    </p>
  )
}

function TrackFacts({ track, view, exam }: { track: Track; view: TrackView; exam: AppData['college']['exam'] }) {
  const { minimum, subjects, result } = track
  const evaluated = evaluateMinimum(minimum, exam)
  const notes = [...track.notes, ...(subjects?.notes ?? []), ...minimum.notes, ...(result?.notes ?? [])]
  return (
    <dl className="track-detail">
      <div>
        <dt>수능 최저</dt>
        <dd>
          <Badge label={view.minimum} />
          {evaluated.kind === 'unmet' && <small>{evaluated.reasons.join(', ')}</small>}
          {evaluated.kind === 'needInput' && <small>예상 등급이 필요한 영역: {evaluated.areas.join(', ')}</small>}
          {minimum.text !== null && (
            <p>
              {minimum.text} {minimum.page !== null && <small>PDF {minimum.page}쪽</small>}
            </p>
          )}
        </dd>
      </div>
      <div>
        <dt>전형요소</dt>
        <dd>{track.elements ?? '확인 필요'}</dd>
      </div>
      <div>
        <dt>반영 교과</dt>
        <dd>{subjectsText(track)}</dd>
      </div>
      {result && (
        <div>
          <dt>입결</dt>
          <dd>
            {result.academicYear}학년도 {result.gradeScale}등급제, {result.track}, {result.unit}
            <small>{result.basis}</small>
          </dd>
        </div>
      )}
      {notes.length > 0 && (
        <div>
          <dt>주의할 점</dt>
          <dd>
            <ul>
              {notes.map(note => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </dd>
        </div>
      )}
      <div>
        <dt>출처</dt>
        <dd>
          {track.sourceId === null ? <p>2028학년도 원문 확인 필요</p> : <SourceLink id={track.sourceId} page={track.page} />}
          {result && <SourceLink id={result.sourceId} page={result.page} />}
        </dd>
      </div>
    </dl>
  )
}
