import { CUTS5, gradeFromRank, rankTable, toNextGrade } from '../lib/rankGrade'
import type { Course } from '../lib/types'

/** 수강자 수만으로 보는 등급별 마지막 등수. 석차를 몰라도 쓸 수 있다 */
export function RankTable({ course: { rank, tieCount, headcount } }: { course: Course }) {
  const table = headcount === null ? null : rankTable(headcount)
  if (headcount === null || table === null) return null
  const input = rank === null ? null : { rank, tieCount, headcount }
  const next = input && toNextGrade(input)
  const grade = input && gradeFromRank(input, CUTS5)
  return (
    <div className="ranks">
      <p>
        <b>{headcount}명이면</b> 등급별 마지막 등수 <small>석차를 몰라도 볼 수 있어요</small>
      </p>
      <ol>
        {table.map((end, i) => (
          <li key={i}>
            <small>{i + 1}등급</small>
            {end === (table[i - 1] ?? 0) ? '없음' : `${end}등`}
          </li>
        ))}
      </ol>
      {next !== null && grade !== null && (
        <p>
          {rank}등이면 {grade - 1}등급까지 {next}명이에요.
        </p>
      )}
      {headcount <= 5 && <p>수강자가 5명 이하면 학교에 따라 등급이 적히지 않을 수 있어요.</p>}
    </div>
  )
}
