import { describe, expect, test } from 'vitest'
import { findUniversity } from './data'
import { axisFor, findRangeProblems, groupRanges, rangeOf, rangesCsv, rangeText, ranges, type GradeRange, type RangeData } from './ranges'

describe('자료 검사', () => {
  test('범위가 뒤집히거나 겹치거나, 모르는 대학이거나, 출처나 확인일이 빠진 곳이 없다', () => {
    expect(findRangeProblems(ranges)).toEqual([])
    expect(ranges.items).toHaveLength(40)
  })

  test.each<[string, (d: RangeData) => void]>([
    ['뒤집힌 범위', d => (d.items[0].high = 1)],
    ['1등급보다 좋은 값', d => (d.items[0].low = 0.9)],
    ['모르는 대학', d => (d.items[0].universityId = 'nowhere')],
    ['같은 대학 두 번', d => void d.items.push(d.items[0])],
    ['빠진 출처', d => (d.source = '')],
    ['빠진 확인일', d => (d.checkedAt = '')],
  ])('잡는다: %s', (_name, edit) => {
    const copy = structuredClone(ranges)
    edit(copy)
    expect(findRangeProblems(copy)).not.toEqual([])
  })

  test('캠퍼스와 줄임말을 맞게 옮겼다', () => {
    const find = (name: string) => ranges.items.find(i => i.name === name)
    expect(find('연세대')).toMatchObject({ universityId: 'yonsei', low: 1.04, high: 1.13 })
    expect(find('고려대(세종)')).toMatchObject({ universityId: 'korea-sejong', low: 2.08, high: 2.4 })
    expect(find('단국대(천안)')).toMatchObject({ universityId: 'dankook', low: 1.84, high: 2.215 })
    expect(findUniversity(find('서울교대')!.universityId)?.name).toBe('서울교육대학교')
    expect(findUniversity(find('경인교대')!.universityId)?.name).toBe('경인교육대학교')
    expect(find('한국기술교육대')).toMatchObject({ low: 2.17, high: 2.5 })
  })
})

describe('내 평균으로 나누기', () => {
  const names = (avg: number) => Object.fromEntries(Object.entries(groupRanges(avg)).map(([k, items]: [string, GradeRange[]]) => [k, items.map(i => i.name)]))

  test('범위 안, 조금 더 올리면 닿는 곳, 더 높은 곳, 여유 있는 곳으로 빠짐없이 나눈다', () => {
    const groups = names(1.5)
    expect(groups.inside).toHaveLength(14)
    expect(groups.inside.slice(0, 2)).toEqual(['경희대', '세종대'])
    expect(groups.near).toEqual(['건국대', '서울과기대', '서울시립대'])
    expect(groups.higher).toHaveLength(8)
    expect(groups.higher[0]).toBe('한양대')
    expect(groups.lower.slice(0, 2)).toEqual(['가천대', '부산대'])
    for (let c = 100; c <= 500; c++) expect(Object.values(groupRanges(c / 100)).flat()).toHaveLength(40)
  })

  test('끝값에 딱 걸리면 범위 안이고, 화면에 보이는 둘째 자리로 나눈다', () => {
    expect(names(1.13).inside).toContain('연세대')
    expect(names(1.134).inside).toContain('연세대')
    expect(names(1.136).inside).not.toContain('연세대')
    expect(names(1.04).inside).toEqual(['연세대'])
    expect(names(1).inside).toEqual([])
  })
})

test('그림의 양 끝은 1등급부터 모든 범위와 내 평균을 담는 값까지다', () => {
  expect(axisFor(1.5)).toMatchObject({ min: 1, max: 2.5 })
  expect(axisFor(null)).toMatchObject({ min: 1, max: 2.5 })
  expect(axisFor(3.2)).toMatchObject({ min: 1, max: 3.5 })
  expect(axisFor(5)).toMatchObject({ min: 1, max: 5 })
  expect([1, 1.75, 2.5].map(axisFor(1.5).percent)).toEqual([0, 50, 100])
})

test('대학 전체 범위는 캠퍼스가 따로 적힌 줄을 섞지 않는다', () => {
  expect(rangeOf('konkuk')).toMatchObject({ low: 1.16, high: 1.43 })
  expect(rangeOf('dankook')).toMatchObject({ low: 1.43, high: 1.79 })
  expect(rangeOf('snu')).toBeUndefined()
})

test('엑셀에서 한글이 깨지지 않는 표를 만든다', () => {
  const lines = rangesCsv().split('\r\n')
  expect(lines[0]).toBe('\uFEFF대학,5등급 범위,시작,끝')
  expect(lines[1]).toBe('연세대,1.04~1.13,1.04,1.13')
  expect(lines.filter(Boolean)).toHaveLength(41)
})

test('범위는 물결표로 잇고, 한 등급뿐이면 숫자 하나만 쓴다', () => {
  expect(rangeText({ low: 1.1, high: 2.215 })).toBe('1.10~2.215')
  expect(rangeText({ low: 1.16, high: 1.16 })).toBe('1.16')
})
