import { expect, test } from 'vitest'
import { average } from './average'
import { findItem } from './college/list'
import { createSampleData } from './sample'
import { parseData } from './storage'

test('예시 성적은 저장 데이터와 같은 모양이고, 모든 탭에 보여줄 것이 있다', () => {
  const sample = createSampleData()
  expect(parseData(JSON.stringify(sample))).toEqual({ ok: true, data: sample })
  expect(average(sample.courses)).toBeGreaterThan(1)
  expect(sample.goal.target).not.toBeNull()
  expect(sample.college.starred.every(id => findItem(sample.college, id))).toBe(true)
  expect(sample.college.starred.length).toBeGreaterThan(0)
})

test('부를 때마다 새로 만들어 서로 영향을 주지 않는다', () => {
  expect(createSampleData().courses).not.toBe(createSampleData().courses)
  expect(createSampleData()).toEqual(createSampleData())
})
