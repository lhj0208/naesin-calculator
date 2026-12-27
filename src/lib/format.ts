/** 소수 둘째 자리로 반올림한다. 1.075처럼 이진수로 조금 작게 저장된 값도 올라가게 1e-6의 여유를 둔다 */
const round2 = (n: number) => (Math.round(n * 100 + 1e-6) / 100).toFixed(2)

export function formatAverage(n: number | null): string {
  return n === null ? '–' : round2(n)
}

/** 9등급 환산 범위. 둘째 자리까지 같으면 숫자 하나만 쓴다 */
export function formatRange({ low, high }: { low: number; high: number }): string {
  const [a, b] = [round2(low), round2(high)]
  return a === b ? a : `${a}~${b}`
}

type Pair = '은/는' | '이/가' | '이에요/예요' | '로/으로'

/** 숫자 뒤에 읽는 소리에 맞는 조사를 붙인다. 1.89는, 1.53은 */
export function particle(number: string, pair: Pair): string {
  const last = number.at(-1) ?? ''
  const [first, second] = pair.split('/')
  // 0, 3, 6은 받침으로, 1, 7, 8은 ㄹ 받침으로 끝난다
  if (pair === '로/으로') return number + ('036'.includes(last) ? second : first)
  return number + ('013678'.includes(last) ? first : second)
}

/** 부호를 붙인 차이. 반올림해서 0이면 부호를 쓰지 않는다 */
export function formatDiff(n: number | null): string {
  if (n === null) return '–'
  const text = round2(Math.abs(n))
  if (text === '0.00') return text
  return (n > 0 ? '+' : '−') + text
}
