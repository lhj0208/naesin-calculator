import { useEffect, useReducer, useRef, useState } from 'react'
import { CollegeTab } from './components/college/CollegeTab'
import { ConfirmDialog, type Confirmation } from './components/ConfirmDialog'
import { CourseList } from './components/CourseList'
import { FinalPanel } from './components/FinalPanel'
import { GoalPanel } from './components/GoalPanel'
import { Home } from './components/Home'
import { KakaoNotice } from './components/KakaoNotice'
import { ScenarioPanel } from './components/ScenarioPanel'
import { SettingsDialog } from './components/SettingsDialog'
import { Summary } from './components/Summary'
import { TopBar } from './components/TopBar'
import { isGraded } from './lib/average'
import { createAutosave } from './lib/autosave'
import { keepStorage } from './lib/browser'
import { createDefaultData } from './lib/defaults'
import { browserStorage, readView, writeView } from './lib/prefs'
import { routeHash } from './lib/route'
import { clearOwnKeys, COLLEGE_KEY, DATA_KEY, EXTRA_KEY, loadData } from './lib/storage'
import type { AppData } from './lib/types'
import { createSampleData } from './lib/sample'
import { decodeTransfer, transferIn } from './lib/transfer'
import { reducer, type Action } from './state'
import { useTheme } from './theme'
import { useNewVersion } from './useNewVersion'
import { useRoute } from './useRoute'

/** 학기 수에 맞는 자료와 3-1 기준 자료로 환산을 바꿨다는 안내 */
const TABLE_NOTICE = 'nine-table-2026-12'
/** 예전 숫자를 본 적이 없는 사람에게는 알리지 않는다 */
const skipTableNotice = () => writeView(browserStorage(), { seen: [...readView(browserStorage()).seen, TABLE_NOTICE] })

interface Boot {
  data: AppData
  autosave: ReturnType<typeof createAutosave> | null
  /** 저장된 데이터를 읽지 못한 이유. 있으면 자동 저장을 멈춘다 */
  corrupt: string | null
  /** 대학 칸만 읽지 못한 이유. 성적은 저장하고 대학 칸은 그대로 둔다 */
  collegeCorrupt: string | null
  /** 셋째 칸만 읽지 못한 이유 */
  extraCorrupt: string | null
}

function boot(): Boot {
  const fallback = createDefaultData()
  const clean = { corrupt: null, collegeCorrupt: null, extraCorrupt: null }
  let storage: Storage
  try {
    storage = window.localStorage
  } catch {
    return { data: fallback, autosave: null, ...clean }
  }
  const loaded = loadData(storage)
  const holds = (l: { collegeCorrupt: string | null; extraCorrupt: string | null }) => ({
    holdCollege: l.collegeCorrupt !== null,
    holdExtra: l.extraCorrupt !== null,
  })
  switch (loaded.kind) {
    case 'ok':
      return {
        data: loaded.data,
        // 한 칸에 든 버전 2는 아직 저장하지 않은 것으로 보고, 첫 자동 저장이 칸을 나눠 옮긴다
        autosave: createAutosave(storage, loaded.split ? loaded.data : null, holds(loaded)),
        corrupt: null,
        collegeCorrupt: loaded.collegeCorrupt,
        extraCorrupt: loaded.extraCorrupt,
      }
    case 'empty':
      skipTableNotice()
      return { data: fallback, autosave: createAutosave(storage, fallback), ...clean }
    case 'corrupt':
      return {
        data: loaded.data,
        // 다른 탭의 성적을 받아 저장이 다시 시작돼도 멀쩡한 대학 칸을 덮어쓰지 않게, 읽은 값을 이미 저장된 것으로 본다
        autosave: createAutosave(storage, loaded.data, holds(loaded)),
        corrupt: loaded.reason,
        collegeCorrupt: loaded.collegeCorrupt,
        extraCorrupt: loaded.extraCorrupt,
      }
    case 'unavailable':
      return { data: fallback, autosave: null, ...clean }
  }
}

export function App() {
  const [{ data: initial, autosave, corrupt, collegeCorrupt, extraCorrupt }] = useState(boot)
  const [data, dispatch] = useReducer(reducer, initial)
  const [corruptReason, setCorruptReason] = useState(corrupt)
  const [collegeReason, setCollegeReason] = useState(collegeCorrupt)
  const [extraReason, setExtraReason] = useState(extraCorrupt)
  /** lost는 저장하지 못한 입력이 다른 탭에서 받은 값으로 바뀐 상태 */
  const [saveState, setSaveState] = useState<'ok' | 'failed' | 'lost'>(autosave === null ? 'failed' : 'ok')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [theme, setTheme] = useTheme()
  const { route, go, closeDetail } = useRoute()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [tableNotice, setTableNotice] = useState(() => !readView(browserStorage()).seen.includes(TABLE_NOTICE))
  const closeTableNotice = () => {
    skipTableNotice()
    setTableNotice(false)
  }

  /** 예시를 보는 동안에는 화면만 예시를 쓴다. 내 성적과 저장은 data가 그대로 맡는다 */
  const [sample, setSample] = useState<AppData | null>(null)
  const shown = sample ?? data
  const act = sample ? (action: Action) => setSample(s => s && reducer(s, action)) : dispatch
  const openSample = () => {
    setSample(createSampleData())
    window.scrollTo(0, 0)
  }
  const closeSample = () => {
    setSample(null)
    go({ tab: 'home', detail: null })
  }
  const hasNewVersion = useNewVersion()

  const hasGrades = data.courses.some(isGraded)
  useEffect(() => {
    if (hasGrades) void keepStorage()
  }, [hasGrades])

  const shownTab = useRef(route.tab)
  useEffect(() => {
    if (shownTab.current === route.tab) return
    shownTab.current = route.tab
    window.scrollTo(0, 0)
  }, [route.tab])

  useEffect(() => {
    if (!autosave || corruptReason !== null) return
    const result = autosave.save(data)
    if (result !== 'skipped') setSaveState(result === 'failed' ? 'failed' : 'ok')
  }, [autosave, corruptReason, data])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DATA_KEY && e.newValue !== null) {
        const grades = autosave?.receiveGrades(e.newValue)
        if (!grades) return
        dispatch({ type: 'replaceGrades', grades })
        setCorruptReason(null)
      } else if (e.key === COLLEGE_KEY) {
        const college = autosave?.receiveCollege(e.newValue)
        if (!college) return
        dispatch({ type: 'setCollege', college })
        setCollegeReason(null)
      } else if (e.key === EXTRA_KEY) {
        const extra = autosave?.receiveExtra(e.newValue)
        if (!extra) return
        dispatch({ type: 'setExtra', extra })
        setExtraReason(null)
      } else return
      setSaveState(state => (state === 'failed' ? 'lost' : state))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [autosave])

  const replaceAll = (next: AppData) => {
    dispatch({ type: 'replace', data: next })
    setSample(null)
    setCorruptReason(null)
    setCollegeReason(null)
    setExtraReason(null)
  }

  /** 모든 칸이 저장된 뒤에만 화면을 바꾼다. 저장소를 아예 쓸 수 없으면 이번 화면에서만 바꾼다 */
  const importData = (next: AppData): boolean => {
    if (autosave && !autosave.saveAll(next)) return false
    replaceAll(next)
    return true
  }

  const reset = () => {
    try {
      clearOwnKeys(window.localStorage)
    } catch {
      // 저장소가 막혀 있으면 지울 것도 없다. 화면만 처음으로 돌린다.
    }
    setTheme('system')
    closeTableNotice()
    const next = createDefaultData()
    if (autosave) setSaveState(autosave.saveAll(next) ? 'ok' : 'failed')
    replaceAll(next)
  }

  /** 옮기기 결과. 확인하기 전에는 아무것도 바꾸지 않는다 */
  const [moveMessage, setMoveMessage] = useState<string | null>(null)
  const askMove = async (payload: string) => {
    const moved = await decodeTransfer(payload)
    if (!moved.ok) {
      setSettingsOpen(false)
      return setMoveMessage(`옮기지 못했어요. ${moved.reason} 지금 성적은 그대로예요.`)
    }
    const next = moved.data
    const mine = latest.current.courses.filter(isGraded).length
    setConfirmation({
      title: `${next.courses.length}과목을 옮길까요?`,
      body: `링크에 든 성적, 목표, 대학 ${next.college.list.length}곳으로 이 기기의 값을 모두 바꿔요.${
        mine > 0 ? ` 지금 이 기기에 등급을 넣은 ${mine}과목은 사라져요. 필요하면 취소하고 먼저 내보내세요.` : ''
      }`,
      confirmLabel: '옮기기',
      onConfirm: () => {
        setSettingsOpen(false)
        setMoveMessage(
          importData(next) ? '성적을 옮겼어요.' : '옮기지 못했어요. 브라우저의 저장 공간이 모자라요. 지금 성적은 그대로예요.',
        )
      },
    })
  }

  const latest = useRef(data)
  const ask = useRef(askMove)
  useEffect(() => {
    latest.current = data
    ask.current = askMove
  })
  useEffect(() => {
    const open = () => {
      const payload = transferIn(location.hash)
      if (payload === null) return
      // 취소해도 주소에 성적이 남지 않게 읽자마자 지운다
      history.replaceState(null, '', routeHash({ tab: 'home', detail: null }))
      void ask.current(payload)
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])

  return (
    <>
      <TopBar tab={route.tab} data={shown} onSettings={() => setSettingsOpen(true)} />
      <main>
        {sample && (
          <p className="notice slim" role="status">
            가상의 예시 성적이에요. 고쳐도 저장하지 않고, 내 성적은 그대로예요.
            <button type="button" className="text" onClick={closeSample}>
              예시 닫기
            </button>
          </p>
        )}
        {moveMessage !== null && (
          <p className="notice slim" role="status">
            {moveMessage}
            <button type="button" className="text" onClick={() => setMoveMessage(null)}>
              확인
            </button>
          </p>
        )}
        <KakaoNotice />
        {hasNewVersion && (
          <p className="notice slim" role="status">
            새 버전이 있어요. 성적은 그대로예요.
            <button type="button" className="text" onClick={() => location.reload()}>
              새로고침
            </button>
          </p>
        )}
        {corruptReason !== null && (
          <p className="notice" role="alert">
            저장된 성적을 읽을 수 없어요. {corruptReason} 원래 값을 지우지 않으려고 자동 저장을 멈췄어요. 설정에서 초기화하거나 백업 파일을 불러오면 다시 저장해요.
          </p>
        )}
        {collegeReason !== null && (
          <p className="notice" role="alert">
            저장된 대학 정보를 읽을 수 없어요. {collegeReason} 원래 값을 지우지 않으려고 대학 정보만 저장을 멈췄어요. 성적은 그대로
            저장돼요. 설정에서 초기화하거나 백업 파일을 불러오면 다시 저장해요.
          </p>
        )}
        {extraReason !== null && (
          <p className="notice" role="alert">
            저장된 목표 기준을 읽을 수 없어요. {extraReason} 원래 값을 지우지 않으려고 이 정보만 저장을 멈췄어요. 성적은 그대로 저장돼요.
            설정에서 초기화하거나 백업 파일을 불러오면 다시 저장해요.
          </p>
        )}
        {saveState === 'lost' && (
          <p className="notice" role="alert">
            다른 탭에서 저장한 성적을 받았어요. 이 탭에서 저장하지 못했던 입력은 사라졌어요. 빠진 성적이 없는지 확인해 주세요.
          </p>
        )}
        {saveState === 'failed' && (
          <p className="notice" role="alert">
            저장되지 않습니다. 브라우저의 저장 공간이 막혔거나 가득 찼어요. 창을 닫으면 입력한 성적이 사라져요.
          </p>
        )}
        {/* 다른 탭을 보는 동안에도 고른 학기와 열어 둔 과목이 남도록 숨기기만 한다 */}
        <div hidden={route.tab !== 'home'}>
          <Home
            data={shown}
            dispatch={act}
            go={go}
            onCloseTableNotice={tableNotice && !sample ? closeTableNotice : null}
            onSample={openSample}
            confirm={setConfirmation}
          />
        </div>
        <div hidden={route.tab !== 'grades'}>
          {/* 열어 둔 학기와 과목이 예시와 내 성적 사이에 섞이지 않게 새로 그린다 */}
          <CourseList key={sample ? 'sample' : 'mine'} courses={shown.courses} extra={shown.extra} dispatch={act} confirm={setConfirmation} />
        </div>
        <div hidden={route.tab !== 'goal'}>
          <GoalPanel data={shown} dispatch={act} />
          <FinalPanel key={sample ? 'sample-final' : 'final'} data={shown} dispatch={act} />
          <ScenarioPanel key={sample ? 'sample' : 'mine'} data={shown} dispatch={act} />
        </div>
        <div hidden={route.tab !== 'college'}>
          <CollegeTab
            data={shown}
            dispatch={act}
            confirm={setConfirmation}
            detail={route.detail}
            onOpen={id => go({ tab: 'college', detail: id })}
            onClose={closeDetail}
            onGoal={() => go({ tab: 'goal', detail: null })}
          />
        </div>
      </main>
      <div className="picture" aria-hidden="true" inert>
        <Summary courses={data.courses} />
      </div>
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onTheme={setTheme}
        onMoveIn={payload => void askMove(payload)}
        data={data}
        confirm={setConfirmation}
        onImport={importData}
        onReset={reset}
      />
      <ConfirmDialog
        open={confirmation !== null}
        title={confirmation?.title ?? ''}
        body={confirmation?.body ?? ''}
        confirmLabel={confirmation?.confirmLabel ?? ''}
        onConfirm={() => {
          confirmation?.onConfirm()
          setConfirmation(null)
        }}
        onCancel={() => setConfirmation(null)}
      />
    </>
  )
}
