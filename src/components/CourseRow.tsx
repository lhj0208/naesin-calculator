import { useEffect, useRef } from 'react'
import { CUTS5, gradeFromRank, gradeToFill, parseRank, rankStatus } from '../lib/rankGrade'
import { parseInteger } from '../lib/storage'
import { achievementsFor, inferCourse } from '../lib/courseInfo'
import {
  GRADES,
  GROUPS,
  KINDS,
  type Achievement,
  type Course,
  type CourseExtra,
  type CourseKind,
  type Grade5,
  type GradeValue,
  type SubjectGroup,
} from '../lib/types'
import { CreditsField } from './CreditsField'
import { NumberField } from './NumberField'
import { RankTable } from './RankTable'

export interface Expansion {
  /** 펼치면서 초점을 둘 칸 */
  focus: 'name' | 'rank' | null
}

interface Props {
  course: Course
  info: CourseExtra
  expansion: Expansion | null
  onExpand(focus: Expansion['focus']): void
  onCollapse(): void
  onChange(patch: Partial<Omit<Course, 'id'>>): void
  onInfo(patch: Partial<CourseExtra>): void
  /** 과목명을 고치고 칸을 벗어났을 때 */
  onNameDone(): void
  isFirst: boolean
  isLast: boolean
  onMove(delta: -1 | 1): void
  onRemove(): void
}

const CHOICES: Exclude<GradeValue, null>[] = [...GRADES, 'none']
const parseCount = (text: string) => parseInteger(text, 1)
const parseRankOnly = (text: string) => parseRank(text)?.rank ?? null

export function CourseRow({
  course,
  info,
  expansion,
  onExpand,
  onCollapse,
  onChange,
  onInfo,
  onNameDone,
  isFirst,
  isLast,
  onMove,
  onRemove,
}: Props) {
  const label = course.name || '이름 없는 과목'
  const more = useRef<HTMLDivElement>(null)
  const nameBefore = useRef(course.name)
  const achievements = achievementsFor(course.name, info.kind)
  const hasRank = !['empty', 'incomplete'].includes(rankStatus(course))

  useEffect(() => {
    if (expansion?.focus) more.current?.querySelector<HTMLInputElement>(`input[name="${expansion.focus}"]`)?.focus()
  }, [expansion])

  /** 석차 칸을 벗어날 때 등급이 비었으면 채운다. 치는 도중의 숫자로 등급이 정해지지 않게 끝난 뒤에 한다 */
  const settle = (patch: Partial<Course> = {}) => {
    const grade = gradeToFill({ ...course, ...patch })
    if (grade !== null) onChange({ ...patch, grade })
    else if (Object.keys(patch).length > 0) onChange(patch)
  }

  const move = (delta: -1 | 1) => {
    onMove(delta)
    // 줄이 옮겨지면 초점이 풀릴 수 있고, 끝에 닿으면 누른 단추를 더 누를 수 없다
    setTimeout(() => {
      const [up, down] = more.current?.querySelectorAll<HTMLButtonElement>('.move') ?? []
      const [pressed, opposite] = delta === -1 ? [up, down] : [down, up]
      const target = pressed?.disabled ? opposite : pressed
      target?.focus()
    })
  }

  return (
    <li className="course">
      <div className="course-title">
        <button
          type="button"
          className="course-name"
          aria-expanded={expansion !== null}
          onClick={() => (expansion ? onCollapse() : onExpand(null))}
        >
          <span>{label}</span>
        </button>
        <CreditsField course={label} value={course.credits} onCommit={credits => onChange({ credits })} />
        {hasRank && course.grade !== 'none' && (
          <button type="button" className="rank-mark" aria-label={`${label} 석차 고치기`} onClick={() => onExpand('rank')}>
            <span>석차</span>
          </button>
        )}
        {!hasRank && course.grade !== 'none' && (
          <button type="button" className="text rank-add" aria-label={`${label} 석차 넣기`} onClick={() => onExpand('rank')}>
            + 석차
          </button>
        )}
      </div>
      <div className="grades" role="group" aria-label={`${label} 등급`}>
        {CHOICES.map(g => (
          <button
            key={g}
            type="button"
            aria-pressed={course.grade === g}
            onClick={() => onChange({ grade: course.grade === g ? null : g })}
          >
            {g === 'none' ? '없음' : g}
          </button>
        ))}
      </div>
      {expansion && (
        <div className="course-more" ref={more}>
          <label className="field wide">
            <span>과목명</span>
            <input
              type="text"
              name="name"
              value={course.name}
              onFocus={() => {
                nameBefore.current = course.name
              }}
              onChange={e => onChange({ name: e.target.value })}
              onBlur={() => {
                if (course.name !== nameBefore.current && inferCourse(course.name)) onNameDone()
              }}
            />
          </label>
          <label className="field">
            <span>교과군</span>
            <select value={course.group} onChange={e => onChange({ group: e.target.value as SubjectGroup })}>
              {GROUPS.map(g => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>과목 종류</span>
            <select
              value={info.kind ?? ''}
              onChange={e => {
                const kind = (e.target.value || null) as CourseKind | null
                const isAllowed = info.achievement !== null && achievementsFor(course.name, kind).includes(info.achievement)
                onInfo({ kind, achievement: isAllowed ? info.achievement : null })
              }}
            >
              <option value="">모름</option>
              {KINDS.map(k => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>성취도</span>
            <select value={info.achievement ?? ''} onChange={e => onInfo({ achievement: (e.target.value || null) as Achievement | null })}>
              <option value="">–</option>
              {/* 과목 이름을 고쳐 범위가 바뀌어도 이미 넣은 값은 보인다 */}
              {[...new Set([...achievements, ...(info.achievement ? [info.achievement] : [])])].map(a => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={info.excluded} onChange={e => onInfo({ excluded: e.target.checked })} />
            비교할 때 빼기
          </label>
          <NumberField
            label="석차"
            name="rank"
            nullable
            value={course.rank}
            parse={parseRankOnly}
            onCommit={rank => onChange({ rank })}
            onDone={text => {
              const parsed = parseRank(text)
              settle(parsed?.tieCount ? { rank: parsed.rank, tieCount: parsed.tieCount } : {})
            }}
          />
          <NumberField
            label="동점자 수"
            placeholder="1"
            nullable
            value={course.tieCount}
            parse={parseCount}
            onCommit={tieCount => onChange({ tieCount })}
            onDone={() => settle()}
          />
          <NumberField
            label="수강자 수"
            nullable
            value={course.headcount}
            parse={parseCount}
            onCommit={headcount => onChange({ headcount })}
            onDone={() => settle()}
          />
          <RankTable course={course} />
          <div className="course-actions">
            <button type="button" className="text move" disabled={isFirst} aria-label={`${label} 위로`} onClick={() => move(-1)}>
              위로
            </button>
            <button type="button" className="text move" disabled={isLast} aria-label={`${label} 아래로`} onClick={() => move(1)}>
              아래로
            </button>
            <button type="button" className="text danger" aria-label={`${label} 삭제`} onClick={onRemove}>
              삭제
            </button>
          </div>
        </div>
      )}
      {course.grade === 'none' && expansion && <p className="rank-result">석차등급이 나오지 않는 과목이라 평균에서 뺐어요.</p>}
      <RankResult course={course} expanded={expansion !== null} onApply={grade => onChange({ grade })} />
    </li>
  )
}

interface RankResultProps {
  course: Course
  expanded: boolean
  onApply(grade: Grade5): void
}

/** 석차가 잘못됐거나 고른 등급과 다르면 접혀 있어도 알린다 */
function RankResult({ course, expanded, onApply }: RankResultProps) {
  const { rank, tieCount, headcount } = course
  const status = rankStatus(course)
  if (course.grade === 'none' && status === 'empty') return null
  if (status === 'empty') return expanded ? <p className="rank-result">석차는 12(3)처럼 넣어도 돼요. 동점자 수는 나를 포함한 수예요. 비우면 1명이에요.</p> : null
  if (status === 'invalid') return <p className="rank-result error">석차와 동점자 수가 수강자 수보다 커요</p>
  if (status === 'incomplete' || rank === null || headcount === null) {
    if (!expanded) return null
    return <p className="rank-result">동점자 수는 나를 포함한 수예요. 석차와 수강자 수를 모두 넣으면 등급을 계산해요</p>
  }
  const grade = gradeFromRank({ rank, tieCount, headcount }, CUTS5) as Grade5
  if (grade === course.grade) {
    return expanded ? <p className="rank-result">석차로는 {grade}등급, 입력한 등급과 같아요</p> : null
  }
  return (
    <p className="rank-result differs">
      석차로는 {grade}등급
      <button type="button" onClick={() => onApply(grade)}>
        적용
      </button>
    </p>
  )
}
