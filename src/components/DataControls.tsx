import { useRef, useState } from 'react'
import { backupStatus, markBackup, readBackup } from '../lib/backup'
import { today } from '../lib/browser'
import { browserStorage } from '../lib/prefs'
import { isGraded } from '../lib/average'
import { parseData } from '../lib/storage'
import type { AppData } from '../lib/types'
import type { Confirmation } from './ConfirmDialog'

export interface DataControlsProps {
  data: AppData
  confirm(confirmation: Confirmation): void
  /** false면 저장하지 못해 아무것도 바꾸지 않았다는 뜻이다 */
  onImport(data: AppData): boolean
  onReset(): void
}

function download(href: string, name: string) {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
}

export function DataControls({ data, confirm, onImport, onReset }: DataControlsProps) {
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [drawing, setDrawing] = useState(false)
  const backup = readBackup(browserStorage())
  const status = backupStatus(data, backup)
  const say = (text: string, error = false) => setMessage({ text, error })

  const exportFile = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    download(url, `naesin-${today()}.json`)
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    markBackup(browserStorage(), data, today())
    say('백업 파일을 내보냈어요.')
  }

  const importFile = async (selected: File) => {
    let text: string
    try {
      text = await selected.text()
    } catch {
      return say('불러오지 못했어요. 파일을 열 수 없어요. 지금 성적은 그대로예요.', true)
    }
    const parsed = parseData(text)
    if (!parsed.ok) return say(`불러오지 못했어요. ${parsed.reason} 지금 성적은 그대로예요.`, true)
    confirm({
      title: '백업 파일을 불러올까요?',
      body: `지금 성적과 대학 목록을 모두 바꿉니다. 파일에는 ${parsed.data.courses.length}과목과 대학 ${parsed.data.college.list.length}곳이 있어요.`,
      confirmLabel: '불러오기',
      onConfirm: () => {
        if (onImport(parsed.data)) {
          // 방금 불러온 파일이 곧 백업이다
          markBackup(browserStorage(), parsed.data, today())
          say('백업 파일을 불러왔어요.')
        } else say('불러오지 못했어요. 브라우저의 저장 공간이 모자라요. 지금 성적과 대학 목록은 그대로예요.', true)
      },
    })
  }

  const reset = () =>
    confirm({
      title: '모두 초기화할까요?',
      body: '입력한 성적, 예측, 목표, 대학 목록, 수능 예상 등급을 지우고 기본 과목으로 돌아가요. 되돌릴 수 없으니 필요하면 먼저 내보내세요.',
      confirmLabel: '초기화',
      onConfirm: () => {
        onReset()
        say('기본 과목으로 초기화했어요.')
      },
    })

  const savePng = async () => {
    const node = document.getElementById('summary')
    if (!node) return
    setDrawing(true)
    try {
      // 280kB라서 버튼을 누를 때만 내려받는다
      const { toPng } = await import('html-to-image')
      const url = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        style: { margin: '0' },
      })
      download(url, 'naesin-summary.png')
      say('요약을 이미지로 저장했어요.')
    } catch {
      say('이미지를 만들지 못했어요. 새로고침한 뒤 다시 시도하거나 화면을 캡처해 주세요.', true)
    } finally {
      setDrawing(false)
    }
  }

  return (
    <>
      <h3>저장과 백업</h3>
      <div className="backup">
        {backup !== null && (
          <p className={status === 'stale' ? 'backup-state stale' : 'backup-state'}>
            <b>마지막 백업 {backup.at}</b>
            {status === 'stale' && ' 그 뒤에 내용이 바뀌었어요. 다시 내보내 주세요.'}
          </p>
        )}
        {backup === null && data.courses.some(isGraded) && <p className="backup-state stale">아직 백업한 적이 없어요. 한 번 내보내 두세요.</p>}
        <div className="backup-buttons">
          <button type="button" className="primary" onClick={exportFile}>
            내보내기
          </button>
          <button type="button" onClick={() => file.current?.click()}>
            불러오기
          </button>
        </div>
        <p>
          성적은 이 기기의 브라우저에만 저장돼요. 브라우저가 데이터를 지울 수 있으니 가끔 내보내기로 백업하세요. 다른 기기에서는
          불러오기로 옮길 수 있어요.
        </p>
        <details>
          <summary>홈 화면에 추가해 앱처럼 쓰기</summary>
          <p>
            아이폰의 사파리는 7일 동안 열지 않은 사이트의 저장 칸을 지울 수 있어요. 홈 화면에 추가하면 이 규칙에서 빠지고 인터넷 없이도
            열려요. 아이폰은 사파리의 공유 단추에서, 안드로이드는 크롬 메뉴에서 "홈 화면에 추가"를 누르세요.
          </p>
          <p>
            아이폰에서는 추가한 앱의 저장 칸이 사파리와 따로라서 처음에는 비어 있어요. 성적이 사라진 것이 아니에요. 추가하기 전에
            아래의 "내 기기로 옮기기" 링크를 복사해 두고, 앱의 설정에 붙여 넣으세요.
          </p>
        </details>
      </div>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={e => {
          const selected = e.target.files?.[0]
          e.target.value = ''
          if (selected) void importFile(selected)
        }}
      />
      <div className="backup-buttons">
        <button type="button" disabled={drawing} onClick={() => void savePng()}>
          {drawing ? '이미지 만드는 중' : '요약을 PNG로 저장'}
        </button>
        <button type="button" className="danger" onClick={reset}>
          초기화
        </button>
      </div>
      <p className={message?.error ? 'message error' : 'message'} role="status">
        {message?.text}
      </p>
    </>
  )
}
