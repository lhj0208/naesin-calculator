import { describe, expect, test } from 'vitest'
import { reducer } from '../state'
import { createDefaultData } from './defaults'
import { findColumns, planPaste, readRows, readTable } from './paste'
import { makeCourse } from './testCourse'

/** 학생부 모양의 가상 표 */
const TABLE = [
  '교과\t과목\t학점수\t원점수/과목평균\t성취도(수강자수)\t석차등급',
  '국어\t공통국어1\t4\t88/70.1\tB(178)\t2',
  '수학\t공통수학1\t4\t95/61.0\tA(178)\t1',
  '과학\t과학탐구실험1\t1\t\tA\t',
  '체육\t체육1\t2\t\tA\t-',
  '',
  '\t합계\t11\t\t\t',
].join('\r\n')

const read = (text: string) => {
  const table = readTable(text)
  return readRows(table, findColumns(table))
}

describe('표 읽기', () => {
  test('머리글로 칸을 찾아 과목, 학점, 등급, 성취도, 수강자 수를 읽는다', () => {
    const { rows, total } = read(TABLE)
    expect(rows).toEqual([
      { name: '공통국어1', group: '국어', credits: 4, grade: 2, achievement: 'B', rank: null, tieCount: null, headcount: 178 },
      { name: '공통수학1', group: '수학', credits: 4, grade: 1, achievement: 'A', rank: null, tieCount: null, headcount: 178 },
      { name: '과학탐구실험1', group: '과학', credits: 1, grade: 'none', achievement: 'A', rank: null, tieCount: null, headcount: null },
      { name: '체육1', group: '기타', credits: 2, grade: 'none', achievement: 'A', rank: null, tieCount: null, headcount: null },
    ])
    // 합계 줄은 과목이 아니고, 읽은 학점과 견줄 때만 쓴다
    expect(total).toBe(11)
  })

  test('석차(동석차수)와 수강자 수가 한 칸이나 두 칸에 있어도 읽는다', () => {
    const one = read('과목명\t단위수\t석차(동석차수)/수강자수\t석차등급\n대수\t4\t12(3)/178\t1')
    expect(one.rows[0]).toMatchObject({ credits: 4, rank: 12, tieCount: 3, headcount: 178, grade: 1 })
    const two = read('과목명\t학점\t석차\t수강자수\n대수\t4\t24\t230')
    expect(two.rows[0]).toMatchObject({ rank: 24, tieCount: null, headcount: 230, grade: null })
  })

  test('탭이 없으면 두 칸 이상의 빈칸으로 나눈다', () => {
    expect(read('과목    학점   석차등급\n확률과 통계    4   2').rows).toMatchObject([{ name: '확률과 통계', credits: 4, grade: 2, group: '수학' }])
  })

  test('머리글이 없으면 칸을 짐작하지 않고, 사람이 고른 칸으로 읽는다', () => {
    const table = readTable('대수\t4\t1\n물리학\t4\t2')
    const columns = findColumns(table)
    expect(columns.name).toBeNull()
    expect(readRows(table, columns).rows).toEqual([])
    expect(readRows(table, { ...columns, name: 0, credits: 1, grade: 2 }).rows).toMatchObject([
      { name: '대수', credits: 4, grade: 1 },
      { name: '물리학', credits: 4, grade: 2 },
    ])
  })

  test('이름으로 교과를 알 수 없으면 비워 두고, 잘못된 숫자는 버린다', () => {
    const { rows } = read('과목\t학점\t석차등급\n가상 탐험\t0\t9\n경제 수학\t2.5\t3등급')
    expect(rows).toMatchObject([
      { name: '가상 탐험', group: null, credits: null, grade: null },
      { name: '경제 수학', group: '수학', credits: null, grade: 3 },
    ])
  })

  test('엑셀에서 칸 안에 줄바꿈이 있어도 한 칸으로 읽는다', () => {
    const { rows } = read('과목\t"학점\n(단위)"\t"석차\n등급"\t비고\n대수\t4\t1\t"그는 ""참""이라\n했다"\n물리학\t3\t2\t')
    expect(rows).toMatchObject([{ name: '대수', credits: 4, grade: 1 }, { name: '물리학', credits: 3, grade: 2 }])
    expect(rows).toHaveLength(2)
  })

  test('석차등급이 없다고 알려진 과목은 등급 칸이 비어 있어도 없음이다', () => {
    expect(read('과목\t학점\t석차등급\n여행지리\t3\t\n대수\t4\t').rows.map(r => r.grade)).toEqual(['none', null])
  })

  test('빈 글이나 표가 아닌 글에서는 과목을 찾지 않는다', () => {
    expect(read('').rows).toEqual([])
    expect(read('안녕하세요\n성적표입니다').rows).toEqual([])
  })
})

describe('넣기 전 계획', () => {
  const courses = [
    makeCourse({ id: 'a', semester: '1-1', name: '공통국어1' }),
    makeCourse({ id: 'b', semester: '1-1', name: '공통수학1', grade: 3 }),
    makeCourse({ id: 'c', semester: '1-2', name: '과학탐구실험1' }),
  ]

  test('같은 학기의 같은 이름은 채우고, 나머지는 새로 만든다. 바뀌는 등급은 앞뒤를 보여준다', () => {
    const items = planPaste(read(TABLE).rows, courses, '1-1')
    expect(items.map(i => [i.row.name, i.courseId, i.status, i.include])).toEqual([
      ['공통국어1', 'a', 'fill', true],
      ['공통수학1', 'b', 'change', true],
      ['과학탐구실험1', null, 'add', true],
      ['체육1', null, 'add', true],
    ])
    expect(items[1].before).toBe(3)
  })

  test('표에 같은 과목이 두 번 있으면 뒤의 것은 고르지 않은 채 알린다', () => {
    const rows = read('과목\t학점\t석차등급\n대수\t4\t1\n대 수\t4\t2').rows
    expect(planPaste(rows, [], '2-1').map(i => [i.status, i.include])).toEqual([['add', true], ['duplicate', false]])
  })

  test('넣으면 고른 줄만 바뀌고, 읽지 못한 칸은 원래 값을 지키고, 성취도도 들어간다', () => {
    const state = { ...createDefaultData(), courses: [{ ...courses[0], headcount: 100, rank: 5 }, courses[1], courses[2]] }
    const items = planPaste(read(TABLE).rows, state.courses, '1-1').map(i => (i.row.name === '체육1' ? { ...i, include: false } : i))
    const next = reducer(state, { type: 'applyPaste', semester: '1-1', items })
    expect(next.courses.map(c => [c.name, c.semester, c.grade, c.credits, c.headcount, c.rank])).toEqual([
      ['공통국어1', '1-1', 2, 4, 178, 5],
      ['공통수학1', '1-1', 1, 4, 178, null],
      ['과학탐구실험1', '1-2', null, 4, null, null],
      ['과학탐구실험1', '1-1', 'none', 1, null, null],
    ])
    expect(next.extra.courses.a).toMatchObject({ achievement: 'B' })
    expect(next.extra.courses[next.courses[3].id]).toMatchObject({ kind: '공통', achievement: 'A' })
    expect(next.courses[2]).toBe(state.courses[2])
  })

  test('석차로 채워질 등급을 넣기 전에 보여준다', () => {
    const rows = read('과목\t석차\t수강자수\n공통국어1\t12\t178\n공통수학1\t12\t178\n대수\t24\t230').rows
    expect(planPaste(rows, courses, '1-1').map(i => [i.status, i.before, i.after])).toEqual([
      ['fill', null, 1],
      // 직접 고른 등급은 석차가 바꾸지 않는다
      ['same', 3, 3],
      ['add', null, 2],
    ])
  })

  test('등급 없이 석차만 있으면 석차로 채운다', () => {
    const rows = read('과목명\t학점\t석차\t수강자수\n대수\t4\t24\t230').rows
    const next = reducer({ ...createDefaultData(), courses: [] }, { type: 'applyPaste', semester: '2-1', items: planPaste(rows, [], '2-1') })
    expect(next.courses).toMatchObject([{ name: '대수', semester: '2-1', grade: 2, group: '수학' }])
  })
})
