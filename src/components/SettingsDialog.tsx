import { useEffect, useRef, useState } from 'react'
import type { Theme } from '../theme'
import { DataControls, type DataControlsProps } from './DataControls'
import { LimitsDialog } from './LimitsDialog'
import { MovePanel } from './MovePanel'
import { ThemeToggle } from './ThemeToggle'

interface Props extends DataControlsProps {
  open: boolean
  onClose(): void
  theme: Theme
  onTheme(theme: Theme): void
  onMoveIn(payload: string): void
}

export function SettingsDialog({ open, onClose, theme, onTheme, onMoveIn, ...data }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [showingLimits, setShowingLimits] = useState(false)

  useEffect(() => {
    if (open) ref.current?.showModal()
    else ref.current?.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="settings"
      aria-labelledby="settings-title"
      // 안쪽에 연 창이 닫히는 신호도 여기까지 올라온다
      onClose={e => {
        if (e.target === ref.current) onClose()
      }}
      onClick={e => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="settings-body">
        <div className="head">
          <h2 id="settings-title">설정</h2>
          <button type="button" className="text" onClick={onClose}>
            닫기
          </button>
        </div>
        <h3>화면 테마</h3>
        <ThemeToggle theme={theme} onChange={onTheme} />
        <DataControls {...data} />
        <MovePanel data={data.data} onMoveIn={onMoveIn} />
        <h3>안내</h3>
        <div className="backup-buttons">
          <button type="button" aria-haspopup="dialog" onClick={() => setShowingLimits(true)}>
            이 계산기가 하지 않는 것
          </button>
          <a className="button" href="https://github.com/milky-cute/naesin-calculator/issues" target="_blank" rel="noreferrer">
            의견 보내기
          </a>
        </div>
        <p className="lead">의견은 깃허브에 누구나 볼 수 있게 올라가요. 성적이나 이름은 적지 마세요.</p>
        <LimitsDialog open={showingLimits} onClose={() => setShowingLimits(false)} />
        <p className="license">
          글꼴 Pretendard는 SIL Open Font License 1.1을 따라요.{' '}
          <a href={`${import.meta.env.BASE_URL}pretendard-LICENSE.txt`}>라이선스 전문</a>
        </p>
      </div>
    </dialog>
  )
}
