import { useState, type Dispatch } from 'react'
import { findColumns, planPaste, readRows, readTable, type Column, type Columns, type PasteItem, type PasteRow } from '../lib/paste'
import { parseInteger } from '../lib/storage'
import { GROUPS, type Course, type SemesterId, type SubjectGroup } from '../lib/types'
import type { Action } from '../state'
import { Modal } from './Modal'
import { NumberField } from './NumberField'

const COLUMN_NAMES: [Column, string][] = [
  ['name', '과목'],
  ['credits', '학점'],
  ['grade', '석차등급'],
  ['achievement', '성취도'],
  ['rank', '석차'],
  ['headcount', '수강자 수'],
]

const parseCount = (text: string) => parseInteger(text, 1)

function what({ status, before, after }: PasteItem): string {
  const show = (grade: PasteItem['before']) => (grade === 'none' ? '없음' : (grade ?? '빈칸'))
  switch (status) {
    case 'add':
      return '새로 추가'
    case 'fill':
      return '빈칸 채우기'
    case 'change':
      return `등급 ${show(before)} → ${show(after)}`
    case 'same':
      return '등급 그대로'
    case 'duplicate':
      return '표에 두 번 있음'
  }
}

interface Props {
  open: boolean
  onClose(): void
  courses: Course[]
  semester: SemesterId
  dispatch: Dispatch<Action>
}

/** 성적표의 표를 붙여 넣고 미리 본다. 넣기를 누르기 전에는 성적을 바꾸지 않는다 */
export function PasteDialog({ open, onClose, courses, semester, dispatch }: Props) {
  const [text, setText] = useState('')
  /** 사람이 고친 칸 번호 */
  const [columns, setColumns] = useState<Partial<Columns>>({})
  /** 줄 번호 → 사람이 채우거나 바꾼 값 */
  const [edits, setEdits] = useState<Record<number, Partial<PasteRow> & { include?: boolean }>>({})

  const table = readTable(text)
  const found = findColumns(table)
  const used: Columns = { ...found, ...columns }
  const { rows, total } = readRows(table, used)
  const fixed = rows.map((row, i): PasteRow => ({ ...row, group: edits[i]?.group ?? row.group, credits: edits[i]?.credits ?? row.credits }))
  const items = planPaste(fixed, courses, semester).map((item, i) => ({ ...item, include: edits[i]?.include ?? item.include }))
  /** 이미 있는 과목은 교과군과 학점을 알고 있어 묻지 않는다 */
  const asks = (item: PasteItem) => item.include && item.courseId === null && (item.row.group === null || item.row.credits === null)
  const chosen = items.filter(i => i.include)
  const unknown = items.filter(asks).length
  const sum = rows.reduce((n, r) => n + (r.credits ?? 0), 0)
  const width = Math.max(0, ...table.map(cells => cells.length))

  const edit = (i: number, patch: (typeof edits)[number]) => setEdits({ ...edits, [i]: { ...edits[i], ...patch } })
  const reset = (next: string) => {
    setText(next)
    setColumns({})
    setEdits({})
  }
  const close = () => {
    reset('')
    onClose()
  }

  return (
    <Modal open={open} title="성적표 붙여넣기" onClose={close}>
      <p className="lead">
        나이스플러스나 엑셀에서 표를 머리글까지 복사해 붙여 넣으세요. {semester}학기에 넣어요. 붙여 넣은 글은 이 기기 밖으로 나가지 않아요.
      </p>
      <label className="field">
        <span>복사한 표</span>
        <textarea rows={5} value={text} onChange={e => reset(e.target.value)} />
      </label>

      {table.length > 0 && (
        <details key={found.name === null ? 'ask' : 'found'} className="columns" open={found.name === null}>
          <summary>칸 맞추기</summary>
          {found.name === null && <p>머리글을 찾지 못했어요. 과목이 몇 번째 칸인지 골라 주세요.</p>}
          <div className="column-fields">
            {COLUMN_NAMES.map(([column, label]) => (
              <label key={column} className="field">
                <span>{label}</span>
                <select
                  value={used[column] ?? ''}
                  onChange={e => {
                    setColumns({ ...columns, [column]: e.target.value === '' ? null : Number(e.target.value) })
                    setEdits({})
                  }}
                >
                  <option value="">없음</option>
                  {Array.from({ length: width }, (_, i) => (
                    <option key={i} value={i}>
                      {i + 1}번째: {(table[0][i] ?? '').slice(0, 12) || '빈칸'}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
      )}

      {items.length > 0 && (
        <>
          <p className="found" role="status">
            {items.length}과목을 찾았어요.{unknown > 0 && ` 모르는 과목 ${unknown}개를 확인해 주세요.`}
          </p>
          {total !== null && total !== sum && (
            <p className="message error">
              읽은 학점의 합은 {sum}인데 표의 합계는 {total}이라고 적혀 있어요. 빠진 과목이 없는지 확인해 주세요.
            </p>
          )}
          <ul className="preview">
            {items.map((item, i) => {
              const { row } = item
              return (
                <li key={i} className={asks(item) ? 'ask' : undefined}>
                  <label className="check">
                    <input type="checkbox" checked={item.include} onChange={e => edit(i, { include: e.target.checked })} />
                    <b>{row.name}</b>
                  </label>
                  <span>
                    {row.credits ?? '?'}학점, {item.after === 'none' ? '석차등급 없음' : item.after === null ? '등급 빈칸' : `${item.after}등급`}
                    {row.grade === null && typeof item.after === 'number' && item.after !== item.before && ' (석차로 계산)'}
                    {row.achievement && `, 성취도 ${row.achievement}`}
                    {row.rank !== null && `, ${row.rank}등`}
                    {row.headcount !== null && `, ${row.headcount}명`}
                  </span>
                  <small>{what(item)}</small>
                  {/* 고른 뒤에도 다시 바꿀 수 있게, 읽은 값이 비었던 줄에는 칸을 남겨 둔다 */}
                  {item.include && item.courseId === null && (rows[i].group === null || rows[i].credits === null) && (
                    <div className="preview-fields">
                      {rows[i].group === null && (
                        <label className="field">
                          <span>교과군</span>
                          <select value={row.group ?? ''} onChange={e => edit(i, { group: (e.target.value || null) as SubjectGroup | null })}>
                            <option value="">고르기</option>
                            {GROUPS.map(g => (
                              <option key={g}>{g}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      {rows[i].credits === null && (
                        <NumberField label="학점" nullable value={row.credits} parse={parseCount} onCommit={credits => edit(i, { credits })} />
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
      {table.length > 0 && items.length === 0 && found.name !== null && <p className="message error">과목을 찾지 못했어요.</p>}

      <div className="dialog-actions">
        <button type="button" onClick={close}>
          취소
        </button>
        <button
          type="button"
          className="primary"
          disabled={chosen.length === 0 || unknown > 0}
          onClick={() => {
            dispatch({ type: 'applyPaste', semester, items })
            close()
          }}
        >
          {chosen.length}과목 넣기
        </button>
      </div>
    </Modal>
  )
}
