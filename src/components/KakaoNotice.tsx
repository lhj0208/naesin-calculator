import { useState } from 'react'
import { copyText, isKakao, siteUrl } from '../lib/browser'

/** 카카오톡 안에서 열었을 때만 보인다 */
export function KakaoNotice() {
  const [copied, setCopied] = useState<boolean | null>(null)
  if (!isKakao(navigator.userAgent)) return null
  return (
    <div className="notice" role="note">
      <p>
        카카오톡 안에서는 성적이 다른 브라우저로 이어지지 않고, 백업 파일도 저장되지 않을 수 있어요. 사파리나 크롬으로 열어 주세요.
      </p>
      <button type="button" className="text" onClick={() => void copyText(siteUrl()).then(setCopied)}>
        주소 복사
      </button>
      <span role="status">{copied === true ? '복사했어요.' : copied === false ? `복사하지 못했어요. ${siteUrl()}` : ''}</span>
    </div>
  )
}
