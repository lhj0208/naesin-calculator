import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  title: string
  onClose(): void
  children: ReactNode
}

/** 뒤를 막고 가운데에 열리는 창. Esc, 닫기, 바깥을 눌러 닫는다 */
export function Modal({ open, title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    if (open) ref.current?.showModal()
    else ref.current?.close()
  }, [open])

  // 창이 든 탭이 숨으면 창은 안 보이는데 뒤는 계속 막혀 있다. 뒤로 가기로 탭이 바뀌기 전에 닫는다
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const onLeave = () => close.current()
    window.addEventListener('popstate', onLeave)
    return () => window.removeEventListener('popstate', onLeave)
  }, [open])

  return (
    <dialog
      ref={ref}
      className="settings"
      aria-labelledby={id}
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
          <h2 id={id}>{title}</h2>
          <button type="button" className="text" onClick={onClose}>
            닫기
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
