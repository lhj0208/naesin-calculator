import { expect, test } from 'vitest'
import { formatRange } from './format'

test('범위는 물결표로 잇고, 둘째 자리까지 같으면 숫자 하나만 쓴다', () => {
  expect(formatRange({ low: 2.957, high: 3.159 })).toBe('2.96~3.16')
  expect(formatRange({ low: 2, high: 2 })).toBe('2.00')
  expect(formatRange({ low: 2.001, high: 2.004 })).toBe('2.00')
})
