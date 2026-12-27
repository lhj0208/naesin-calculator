import { Modal } from './Modal'

/** 무엇을 하지 않는지 먼저 알린다 */
export function LimitsDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Modal open={open} title="이 계산기가 하지 않는 것" onClose={onClose}>
      <ul className="checks">
        <li>합격 여부나 확률을 예측하지 않아요. 여유, 비슷, 부족은 지난 입결과 견준 참고 표시예요.</li>
        <li>대학마다 다른 교과 점수는 계산하지 않아요. 평균이 같아도 대학 점수는 다를 수 있어요.</li>
        <li>성적을 서버로 보내거나 모으지 않아요. 그래서 다른 학생과 견준 순위도 없어요.</li>
        <li>석차등급을 점수로 예측하지 않아요. 석차등급은 다른 학생의 점수에 달려 있어요.</li>
        <li>가입, 광고, 유료 기능이 없어요.</li>
      </ul>
    </Modal>
  )
}
