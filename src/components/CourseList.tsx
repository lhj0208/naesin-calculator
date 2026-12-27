import { useState, type Dispatch } from 'react'
import { average, isGraded } from '../lib/average'
import { EMPTY_COURSE_EXTRA } from '../lib/courseInfo'
import { formatAverage } from '../lib/format'
import { browserStorage, readView, writeView } from '../lib/prefs'
import { previousSemester, startSemester } from '../lib/semester'
import { parseInteger } from '../lib/storage'
import type { Course, Extra, SemesterId } from '../lib/types'
import type { Action } from '../state'
import type { Confirmation } from './ConfirmDialog'
import { CourseRow, type Expansion } from './CourseRow'
import { Info } from './Info'
import { NumberField } from './NumberField'
import { PasteDialog } from './PasteDialog'
import { SemesterTabs } from './SemesterTabs'

interface Props {
  courses: Course[]
  extra: Extra
  dispatch: Dispatch<Action>
  confirm(confirmation: Confirmation): void
}

const parseCount = (text: string) => parseInteger(text, 1)

export function CourseList({ courses, extra, dispatch: send, confirm }: Props) {
  const [semester, setSemester] = useState(() => startSemester(courses, readView(browserStorage()).semester))
  /** 한 번에 한 과목만 펼친다 */
  const [expanded, setExpanded] = useState<({ id: string } & Expansion) | null>(null)
  const [headcount, setHeadcount] = useState<number | null>(null)
  const [filling, setFilling] = useState(false)
  const [pasting, setPasting] = useState(false)
  const previous = previousSemester(courses, semester)
  const listed = courses.filter(c => c.semester === semester)
  const gradable = listed.filter(c => c.grade !== 'none')
  const graded = gradable.filter(isGraded).length

  /** 펼친 채 두면 돌아왔을 때 초점이 다시 입력칸으로 튄다 */
  const changeSemester = (next: SemesterId) => {
    writeView(browserStorage(), { semester: next })
    setSemester(next)
    setExpanded(null)
  }

  /** 학기를 고르지 않고 바로 고친 사람도 다음에 같은 학기로 돌아온다 */
  const dispatch: Dispatch<Action> = action => {
    writeView(browserStorage(), { semester })
    send(action)
  }

  const remove = (course: Course) =>
    confirm({
      title: '과목을 삭제할까요?',
      body: `${course.name || '이름 없는 과목'}의 성적과 예측 등급을 함께 지워요.`,
      confirmLabel: '삭제',
      onConfirm: () => dispatch({ type: 'removeCourse', id: course.id }),
    })

  const add = () => {
    const id = crypto.randomUUID()
    dispatch({ type: 'addCourse', semester, id })
    setExpanded({ id, focus: 'name' })
  }

  return (
    <section aria-labelledby="grades-title">
      <h2 id="grades-title" className="visually-hidden">
        성적
      </h2>
      <div className="grades-head">
        <SemesterTabs label="입력할 학기" value={semester} onChange={changeSemester} />
        <p className="semester-average">
          <span>
            {semester} 평균 <strong>{formatAverage(average(listed))}</strong>
          </span>
          <small>
            {graded}/{gradable.length}과목 입력
          </small>
          <Info label="성적 넣는 법">
            <p className="popover-title">무엇을 넣나요?</p>
            <p>숫자는 순서로 정하는 석차등급이에요. "없음"은 석차등급이 나오지 않는 과목이고 평균에서 빠져요.</p>
            <p>
              체육·예술, 교양, 과학탐구실험, 사회·과학 융합선택(여행지리, 사회문제 탐구 등 9과목)이 "없음"이에요. 국어·수학·영어
              융합선택은 석차등급이 나와요.
            </p>
            <p>
              과목을 누르면 종류와 성취도를 넣을 수 있어요. 성취도는 점수로 정하는 A부터 E까지의 값이고, 체육·예술과 과학탐구실험은 A부터
              C, 교양은 P예요. 지금은 기록만 하고 평균에는 쓰지 않아요.
            </p>
          </Info>
        </p>
      </div>
      {listed.length === 0 && <p className="empty">아직 과목이 없어요. 과목을 추가하고 등급을 골라 보세요.</p>}
      <ul className="courses">
        {listed.map((course, i) => (
          <CourseRow
            key={course.id}
            course={course}
            info={extra.courses[course.id] ?? EMPTY_COURSE_EXTRA}
            expansion={expanded?.id === course.id ? expanded : null}
            onExpand={focus => setExpanded({ id: course.id, focus })}
            onCollapse={() => setExpanded(null)}
            onChange={patch => dispatch({ type: 'updateCourse', id: course.id, patch })}
            onInfo={patch => dispatch({ type: 'setCourseExtra', id: course.id, patch })}
            onNameDone={() => dispatch({ type: 'fillFromName', id: course.id })}
            isFirst={i === 0}
            isLast={i === listed.length - 1}
            onMove={delta => dispatch({ type: 'moveCourse', id: course.id, delta })}
            onRemove={() => remove(course)}
          />
        ))}
      </ul>
      <div className="list-tools">
        <button type="button" className="add" onClick={add}>
          {semester} 과목 추가
        </button>
        <button type="button" aria-haspopup="dialog" onClick={() => setPasting(true)}>
          표 붙여넣기
        </button>
        {previous !== null && (
          <button type="button" onClick={() => dispatch({ type: 'copySemester', from: previous, to: semester })}>
            {previous} 과목 복사
          </button>
        )}
        {listed.length > 0 && (
          <button type="button" aria-expanded={filling} onClick={() => setFilling(!filling)}>
            수강자 수 한꺼번에
          </button>
        )}
      </div>
      <PasteDialog open={pasting} onClose={() => setPasting(false)} courses={courses} semester={semester} dispatch={dispatch} />
      {filling && listed.length > 0 && (
        <form
          className="fill"
          onSubmit={e => {
            e.preventDefault()
            if (headcount === null) return
            dispatch({ type: 'fillHeadcount', semester, headcount })
            setHeadcount(null)
            setFilling(false)
          }}
        >
          <NumberField label={`${semester} 수강자 수`} nullable value={headcount} parse={parseCount} onCommit={setHeadcount} />
          <button type="submit" className="primary" disabled={headcount === null}>
            빈칸에 넣기
          </button>
          <small>이미 넣은 값은 그대로 둬요.</small>
        </form>
      )}
    </section>
  )
}
