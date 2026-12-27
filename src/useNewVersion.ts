import { useEffect, useState } from 'react'
import { entryScript } from './lib/browser'

const INTERVAL = 10 * 60_000

/** 띄워 둔 화면으로 돌아왔을 때 새 버전이 올라와 있으면 true. 저절로 새로고침하지는 않는다 */
export function useNewVersion(): boolean {
  const [isOld, setIsOld] = useState(false)

  useEffect(() => {
    const mine = entryScript(document.documentElement.outerHTML)
    if (mine === null) return
    let last = Date.now()
    const check = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < INTERVAL) return
      last = Date.now()
      try {
        const response = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' })
        const latest = response.ok ? entryScript(await response.text()) : null
        if (latest !== null && latest !== mine) setIsOld(true)
      } catch {
        // 인터넷이 없으면 다음에 돌아왔을 때 다시 본다
      }
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  return isOld
}
