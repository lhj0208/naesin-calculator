import { useEffect, useState } from 'react'
import { copyText, siteUrl } from '../lib/browser'
import { encodeTransfer, transferIn, transferLink } from '../lib/transfer'
import type { AppData } from '../lib/types'

interface Props {
  data: AppData
  /** 붙여 넣은 링크의 값을 확인 창으로 넘긴다 */
  onMoveIn(payload: string): void
}

/** 내 성적을 다른 기기로 옮기는 링크와, 성적 없이 사이트만 알리는 단추 */
export function MovePanel({ data, onMoveIn }: Props) {
  const [open, setOpen] = useState(false)
  const [link, setLink] = useState('')
  const [pasted, setPasted] = useState('')
  const [message, setMessage] = useState('')

  // 단추를 누른 그 순간에 복사해야 막히지 않는 브라우저가 있어, 링크를 미리 만들어 둔다
  useEffect(() => {
    if (!open) return
    let isCurrent = true
    void encodeTransfer(data).then(payload => {
      if (isCurrent) setLink(transferLink(siteUrl(), payload))
    })
    return () => {
      isCurrent = false
    }
  }, [open, data])

  const share = async () => {
    const url = siteUrl()
    if (navigator.share) {
      try {
        await navigator.share({ title: '내신 계산기', url })
        return
      } catch (e) {
        // 사람이 닫은 것이면 그대로 둔다
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    setMessage((await copyText(url)) ? '사이트 주소를 복사했어요. 성적은 들어 있지 않아요.' : `복사하지 못했어요. ${url}`)
  }

  const payload = transferIn(pasted)
  return (
    <>
      <h3>옮기기와 알리기</h3>
      <div className="backup-buttons">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          내 기기로 옮기기
        </button>
        <button type="button" onClick={() => void share()}>
          친구에게 사이트 알리기
        </button>
      </div>
      {open && (
        <div className="transfer">
          <p>
            <b>이 링크에는 성적이 들어 있어요.</b> 나에게만 보내고, 다른 기기에서 열면 옮길지 물어봐요. 성적은 서버로 가지 않아요.
          </p>
          <label className="field">
            <span>옮기기 링크</span>
            <input type="text" readOnly value={link} onFocus={e => e.target.select()} />
          </label>
          <button
            type="button"
            className="primary"
            disabled={link === ''}
            onClick={() =>
              void copyText(link).then(ok => setMessage(ok ? '옮기기 링크를 복사했어요.' : '복사하지 못했어요. 링크 칸을 길게 눌러 복사해 주세요.'))
            }
          >
            링크 복사
          </button>
          <form
            onSubmit={e => {
              e.preventDefault()
              if (payload === null) return
              setPasted('')
              onMoveIn(payload)
            }}
          >
            <label className="field">
              <span>다른 기기에서 받은 링크 붙여 넣기</span>
              <input type="text" value={pasted} aria-invalid={pasted !== '' && payload === null} onChange={e => setPasted(e.target.value)} />
              <small>홈 화면에 추가한 앱에서는 링크가 브라우저로 열리니 여기에 붙여 넣으세요.</small>
            </label>
            <button type="submit" disabled={payload === null}>
              가져오기
            </button>
          </form>
        </div>
      )}
      <p className="message" role="status">
        {message}
      </p>
    </>
  )
}
