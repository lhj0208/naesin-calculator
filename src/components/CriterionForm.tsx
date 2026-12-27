import { useState } from 'react'
import { parseInteger } from '../lib/storage'
import { GROUPS, type Criterion } from '../lib/types'
import { NumberField } from './NumberField'

const parseWeight = (text: string) => {
  const n = parseInteger(text, 0)
  return n !== null && n <= 100 ? n : null
}

interface Props {
  criterion: Criterion
  onSave(criterion: Criterion): void
  onCancel(): void
  /** 저장한 적이 있는 기준에만 있다 */
  onRemove: (() => void) | null
}

/** 내 기준 하나를 만들거나 고친다. 저장을 누르기 전에는 아무것도 바꾸지 않는다 */
export function CriterionForm({ criterion, onSave, onCancel, onRemove }: Props) {
  const [name, setName] = useState(criterion.name)
  const [groups, setGroups] = useState(criterion.groups ?? [...GROUPS])
  const [weights, setWeights] = useState(criterion.weights)
  const isValid = groups.length > 0 && (weights === null || weights.some(w => w > 0))

  return (
    <form
      className="criterion"
      onSubmit={e => {
        e.preventDefault()
        // 고른 순서와 상관없이 늘 같은 순서로 저장한다
        const chosen = GROUPS.filter(g => groups.includes(g))
        if (isValid) onSave({ ...criterion, name: name.trim(), groups: chosen.length === GROUPS.length ? null : chosen, weights })
      }}
    >
      <label className="field">
        <span>이름</span>
        <input type="text" autoFocus value={name} placeholder="예: 국영수 중심" onChange={e => setName(e.target.value)} />
      </label>
      <fieldset>
        <legend>교과</legend>
        <div className="chips">
          {GROUPS.map(g => (
            <button
              key={g}
              type="button"
              aria-pressed={groups.includes(g)}
              onClick={() => setGroups(groups.includes(g) ? groups.filter(x => x !== g) : [...groups, g])}
            >
              {g}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>학년 비율</legend>
        <label className="check">
          <input type="checkbox" checked={weights !== null} onChange={e => setWeights(e.target.checked ? [20, 40, 40] : null)} />
          학년마다 비율을 다르게
        </label>
        {weights && (
          <div className="weights">
            {weights.map((w, i) => (
              <NumberField
                key={i}
                label={`${i + 1}학년 (%)`}
                value={w}
                parse={parseWeight}
                onCommit={next => setWeights(weights.with(i, next ?? 0) as [number, number, number])}
              />
            ))}
          </div>
        )}
      </fieldset>
      {!isValid && <p className="message error">교과를 하나 이상 고르고, 비율은 하나라도 0보다 크게 넣어 주세요.</p>}
      <div className="dialog-actions">
        {onRemove && (
          <button type="button" className="text danger" onClick={onRemove}>
            지우기
          </button>
        )}
        <button type="button" onClick={onCancel}>
          취소
        </button>
        <button type="submit" className="primary" disabled={!isValid}>
          저장
        </button>
      </div>
    </form>
  )
}
