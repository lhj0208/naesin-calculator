import { expect, test } from 'vitest'
import { explainAverage } from './explain'
import { makeCourse } from './testCourse'

/** 21과목 80학점, 등급×학점의 합 154. 등급 없음 2과목, 미입력 7과목 */
const courses = [
  ...Array.from({ length: 17 }, (_, i) => makeCourse({ credits: 4, grade: i < 5 ? 1 : i < 7 ? 3 : 2 })),
  ...[3, 3, 2, 2].map(grade => makeCourse({ credits: 3, grade: grade as 2 | 3 })),
  ...Array.from({ length: 2 }, () => makeCourse({ credits: 1, grade: 'none' })),
  ...Array.from({ length: 7 }, () => makeCourse({ credits: 4 })),
]

test('식과 쓴 과목 수를 돌려주고, 등급 없음과 아직 안 넣음을 나눠 센다', () => {
  expect(explainAverage(courses)).toEqual({
    points: 154,
    credits: 80,
    exact: '1.925',
    rounded: '1.93',
    used: 21,
    none: 2,
    blank: 7,
    step: '0.05',
  })
})

test('나누어떨어지지 않으면 넷째 자리에서 끊고 말줄임표를 붙인다', () => {
  expect(explainAverage([makeCourse({ credits: 74, grade: 2 }), makeCourse({ credits: 3, grade: 1 })])).toMatchObject({ exact: '1.9610…', rounded: '1.96' })
  expect(explainAverage([makeCourse({ credits: 4, grade: 2 })])).toMatchObject({ exact: '2', rounded: '2.00', step: '1.00' })
})

test('등급을 넣은 과목이 없으면 null이다', () => {
  expect(explainAverage([makeCourse({})])).toBeNull()
})
