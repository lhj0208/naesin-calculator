import { expect, test } from 'vitest'
import { formatRange, particle } from './format'

test('범위는 물결표로 잇고, 둘째 자리까지 같으면 숫자 하나만 쓴다', () => {
  expect(formatRange({ low: 2.957, high: 3.159 })).toBe('2.96~3.16')
  expect(formatRange({ low: 2, high: 2 })).toBe('2.00')
  expect(formatRange({ low: 2.001, high: 2.004 })).toBe('2.00')
})

test('숫자를 읽는 소리에 맞는 조사를 붙인다', () => {
  expect(['1.89', '1.53', '1.20', '1.25'].map(n => particle(n, '은/는'))).toEqual(['1.89는', '1.53은', '1.20은', '1.25는'])
  expect(['2', '3', '1', '7', '6'].map(n => particle(n, '로/으로'))).toEqual(['2로', '3으로', '1로', '7로', '6으로'])
  expect(['1.33', '1.25'].map(n => particle(n, '이에요/예요'))).toEqual(['1.33이에요', '1.25예요'])
  expect(particle('1.24', '이/가')).toBe('1.24가')
})
