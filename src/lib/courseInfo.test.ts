import { expect, test } from 'vitest'
import { achievementsFor, inferCourse } from './courseInfo'

test('석차등급이 없는 사회·과학 융합선택 9과목을 이름으로 알아본다', () => {
  const social = ['여행지리', '역사로 탐구하는 현대 세계', '사회문제 탐구', '금융과 경제생활', '윤리문제 탐구', '기후변화와 지속가능한 세계']
  const science = ['과학의 역사와 문화', '기후변화와 환경생태', '융합과학 탐구']
  for (const name of social) expect(inferCourse(name)).toEqual({ kind: '융합', group: '사회' })
  for (const name of science) expect(inferCourse(name)).toEqual({ kind: '융합', group: '과학' })
})

test('띄어쓰기가 달라도 알아보고, 과학탐구실험은 번호가 붙어도 공통과목이다', () => {
  expect(inferCourse(' 사회문제탐구 ')).toEqual({ kind: '융합', group: '사회' })
  for (const name of ['과학탐구실험', '과학탐구실험1', '과학탐구실험 2']) expect(inferCourse(name)).toEqual({ kind: '공통', group: '과학' })
})

test('석차등급이 나오는 과목은 짐작하지 않는다', () => {
  // 국어·수학·영어 융합선택은 석차등급이 나온다
  expect(['독서 토론과 글쓰기', '실용 통계', '실생활 영어 회화', '사회와 문화', '물리학', ''].map(inferCourse)).toEqual(Array(6).fill(null))
})

test('과목에 따라 나올 수 있는 성취도가 다르다', () => {
  expect(achievementsFor('대수', '일반')).toEqual(['A', 'B', 'C', 'D', 'E'])
  expect(achievementsFor('대수', null)).toEqual(['A', 'B', 'C', 'D', 'E'])
  expect(achievementsFor('체육1', '체육·예술')).toEqual(['A', 'B', 'C'])
  expect(achievementsFor('과학탐구실험1', '공통')).toEqual(['A', 'B', 'C'])
  expect(achievementsFor('진로와 직업', '교양')).toEqual(['P'])
})
