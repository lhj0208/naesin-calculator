import { useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react'
import { COMFORTABLE_MAX, SIMILAR_MAX } from '../../lib/college/criteria'
import { tracksOf } from '../../lib/college/data'
import { buildList, findItem, type Filter, type Group, type Item } from '../../lib/college/list'
import { unitOf } from '../../lib/college/view'
import { formatDiff } from '../../lib/format'
import { TRACK_TYPES, type AppData } from '../../lib/types'
import type { Action } from '../../state'
import type { Confirmation } from '../ConfirmDialog'
import { Info } from '../Info'
import { Condition } from './Condition'
import { DetailPanel } from './DetailPanel'
import { RangeView } from './RangeView'
import { Reorder } from './Reorder'
import { TrackLine } from './TrackLine'
import { UniversitySearch } from './UniversitySearch'

type Place = 'favorites' | 'group'

const FILTERS: Filter[] = ['전체', ...TRACK_TYPES]

interface Props {
  data: AppData
  dispatch: Dispatch<Action>
  confirm(confirmation: Confirmation): void
  /** 주소가 가리키는 전형. 내 목록에 없으면 상세 창을 열지 않는다 */
  detail: string | null
  onOpen(id: string): void
  onClose(): void
  onGoal(): void
}

export function CollegeTab({ data, dispatch, confirm, detail, onOpen, onClose, onGoal }: Props) {
  const { college } = data
  const [filter, setFilter] = useState<Filter>('전체')
  /** 상세 창은 내 목록 옆에 열리므로, 창이 열리면 늘 내 목록을 보여준다 */
  const [isRanges, setIsRanges] = useState(false)
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  /** 상세 창을 연 줄이 있던 묶음. 별표한 전형은 두 묶음에 모두 있다 */
  const openedFrom = useRef<Place>('group')
  const addButton = useRef<HTMLButtonElement>(null)

  const { starred, groups } = buildList(college, filter)
  const open = detail === null ? undefined : findItem(college, detail)
  const isEmpty = college.list.length === 0
  const showsRanges = isRanges && !open

  /** 창이 닫히면 키보드를 열었던 줄로 돌려보낸다 */
  const focusOpened = (id: string) =>
    setTimeout(() => {
      const button = `[data-item="${CSS.escape(id)}"] .open`
      const from = openedFrom.current === 'favorites' ? '.favorites' : '.group:not(.favorites)'
      const target = root.current?.querySelector<HTMLElement>(`${from} ${button}`) ?? root.current?.querySelector<HTMLElement>(button) ?? addButton.current
      target?.focus()
    })

  /** 별을 끄면 관심 전형의 줄이 사라지므로 키보드를 다음 줄로, 없으면 대학별 목록의 같은 전형으로 옮긴다 */
  const focusAfterUnstar = (id: string, index: number) =>
    setTimeout(() => {
      const stars = root.current?.querySelectorAll<HTMLElement>('.favorites .star') ?? []
      const target = stars[Math.min(index, stars.length - 1)] ?? root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"] .star`)
      target?.focus()
    })

  const openId = open?.id ?? null
  const lastOpen = useRef(openId)
  useEffect(() => {
    const closed = lastOpen.current
    lastOpen.current = openId
    // 편집 중에는 전형 줄이 없다. 초점은 누른 단추나 Reorder가 정한 곳에 둔다
    if (closed !== null && openId === null && !editing) focusOpened(closed)
  }, [openId, editing])

  // 목록에 없는 전형의 주소가 남아 있으면 나중에 그 대학을 넣을 때 창이 저절로 열린다
  useEffect(() => {
    if (detail !== null && openId === null) onClose()
  }, [detail, openId, onClose])

  const toggleEditing = () => {
    setEditing(!editing)
    if (open) onClose()
  }

  const line = (item: Item, index: number, place: Place) => (
    <TrackLine
      key={item.id}
      item={item}
      data={data}
      starred={college.starred.includes(item.id)}
      withUniversity={place === 'favorites'}
      selected={item.id === openId}
      onStar={() => {
        dispatch({ type: 'toggleStar', id: item.id })
        if (place === 'favorites') focusAfterUnstar(item.id, index)
      }}
      onOpen={() => {
        openedFrom.current = place
        onOpen(item.id)
      }}
    />
  )

  const addCustom = (universityId: string) => {
    const id = crypto.randomUUID()
    dispatch({ type: 'addCustomTrack', universityId, id })
    onOpen(id)
  }

  return (
    <div className={open ? 'with-detail' : undefined} ref={root}>
      <h2 className="visually-hidden">대학</h2>
      <div className="segmented college-view" role="group" aria-label="보는 방법">
        <button type="button" aria-pressed={!showsRanges} onClick={() => setIsRanges(false)}>
          내 목록
        </button>
        <button
          type="button"
          aria-pressed={showsRanges}
          onClick={() => {
            setIsRanges(true)
            if (open) onClose()
          }}
        >
          내신으로 보기
        </button>
      </div>
      {showsRanges ? (
        <RangeView data={data} dispatch={dispatch} />
      ) : (
        <>
          <Condition data={data} dispatch={dispatch} />
          <div className="tools">
            <div className="segmented" role="group" aria-label="전형 유형">
              {FILTERS.map(value => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                  {value}
                </button>
              ))}
            </div>
            <button type="button" className="text" disabled={isEmpty} aria-expanded={editing && !isEmpty} onClick={toggleEditing}>
              {editing && !isEmpty ? '편집 끝' : '편집'}
            </button>
            <button ref={addButton} type="button" className={adding ? undefined : 'primary'} aria-expanded={adding} onClick={() => setAdding(!adding)}>
              {adding ? '검색 닫기' : '+ 대학 추가'}
            </button>
          </div>
          {adding && (
            <UniversitySearch
              added={new Set(college.list.map(e => e.universityId))}
              onAdd={u => dispatch({ type: 'addUniversity', universityId: u.id })}
              onClose={() => {
                setAdding(false)
                addButton.current?.focus()
              }}
            />
          )}

          {isEmpty ? (
            <p className="empty">대학을 추가하면 입결과 수능 최저를 비교해요.</p>
          ) : editing ? (
            <Reorder
              list={college.list}
              dispatch={dispatch}
              confirm={confirm}
              onEmpty={() => {
                setEditing(false)
                addButton.current?.focus()
              }}
            />
          ) : (
            <>
              {starred.length > 0 && (
                <section className="group favorites" aria-label="관심 전형">
                  <h3>관심 전형</h3>
                  <ul>{starred.map((item, i) => line(item, i, 'favorites'))}</ul>
                </section>
              )}
              {groups.map(group => (
                <UniversityGroup key={group.entry.universityId} group={group} onAddCustom={addCustom}>
                  {group.items.map((item, i) => line(item, i, 'group'))}
                </UniversityGroup>
              ))}
              {starred.length + groups.length === 0 && <p className="empty">이 유형의 전형이 없어요.</p>}
        </>
      )}

      <div className="disclaimer">
        <p>지금은 물리학 계열만 들어 있어요. 9등급은 지난 입시의 70% 컷이고 5등급은 예측이에요. 지원 전 모집요강을 확인하세요.</p>
        <Info label="판정 기준">
          <p className="popover-title">여유, 비슷, 부족은 어떻게 정하나요?</p>
          <p>
            내 9등급 환산값에서 70% 컷을 뺀 차이가 {formatDiff(COMFORTABLE_MAX)} 이하면 여유, {formatDiff(SIMILAR_MAX)} 이하면 비슷, 그보다
            크면 부족이에요. 평균 기준일 때는 3학년 1학기까지 지금 평균을 유지한다고 보고 두 자료로 따로 판정하고, 결과가 다르면 "자료에 따라 다름"이라고 표시해요. 공식 기준이 아니라 이 앱이 임의로 정한 참고 기준이에요.
          </p>
          <p>
            5등급 컷은 예측이에요. 교과전형은 "내신으로 보기"에 있는 대학 전체 범위를 쓰고, 표에 없는 대학과 종합전형은 9등급 컷을 두 자료의 환산표로 바꿔요. 5등급제의 실제 입결은 2028학년도 입시가 끝나야 나와요. 전형을 눌러
            직접 넣을 수도 있어요. 여유, 비슷, 부족은 9등급 컷으로만 정해요.
          </p>
          <p>종합전형과 과기원은 서류와 면접의 영향이 커서 판정하지 않고 "참고만"으로 표시해요.</p>
        </Info>
      </div>

        </>
      )}

      {open && <DetailPanel item={open} data={data} dispatch={dispatch} confirm={confirm} onClose={onClose} onGoal={onGoal} />}
    </div>
  )
}

interface GroupProps {
  group: Group
  onAddCustom(universityId: string): void
  children: ReactNode
}

function UniversityGroup({ group, onAddCustom, children }: GroupProps) {
  const { entry, university, items } = group
  const name = university?.name ?? '목록에서 찾을 수 없는 대학'
  const tracks = tracksOf(entry.universityId)
  const units = new Set(tracks.map(unitOf))
  const isUnresearched = university !== undefined && tracks.length === 0
  return (
    <section className="group" aria-label={name}>
      <h3>
        {name} <small>{units.size === 1 ? [...units][0] : university?.region}</small>
        {university !== undefined && (
          <button type="button" className="text" aria-label={`${name} 전형 직접 입력`} onClick={() => onAddCustom(entry.universityId)}>
            + 직접 입력
          </button>
        )}
      </h3>
      {items.length > 0 && <ul>{children}</ul>}
      {isUnresearched && entry.custom.length === 0 && (
        <p>
          조사한 자료가 없어요.{' '}
          <a href="https://www.adiga.kr/" target="_blank" rel="noreferrer">
            어디가
          </a>
          나{' '}
          <a href={university.admissionUrl ?? university.homepageUrl} target="_blank" rel="noreferrer">
            {university.admissionUrl ? '입학처' : '대학 홈페이지'}
          </a>
          에서 찾은 값을 직접 넣을 수 있어요.
        </p>
      )}
    </section>
  )
}
