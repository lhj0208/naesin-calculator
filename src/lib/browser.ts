/** 사이트 주소. 성적은 들어 있지 않다 */
export const siteUrl = () => new URL(import.meta.env.BASE_URL, location.origin).href

/** 카카오톡 안의 브라우저는 저장 칸이 따로고 파일을 내려받지 못할 수 있다 */
export const isKakao = (userAgent: string) => /KAKAOTALK/i.test(userAgent)

/** 배포할 때마다 이름이 바뀌는 첫 화면 파일의 주소. 개발 화면이나 오류 화면이면 null */
export const entryScript = (html: string): string | null => /src="([^"]*\/assets\/index-[^"]+\.js)"/.exec(html)?.[1] ?? null

/** 이 기기의 날짜로 YYYY-MM-DD */
export function today(): string {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
}

/** 클립보드에 넣는다. 막힌 브라우저면 false */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** 오래 열지 않아도 저장 칸을 지우지 말아 달라고 요청한다. 거절해도 계속 쓸 수 있다 */
export async function keepStorage(): Promise<void> {
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    // 이 기능이 없는 브라우저
  }
}

/** 인터넷이 없어도 열리게 서비스 워커를 켠다 */
export async function startOffline(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
    const { active } = await navigator.serviceWorker.ready
    // 처음 열 때 받은 파일은 서비스 워커가 켜지기 전에 지나갔으므로 따로 담게 한다
    const files = performance.getEntriesByType('resource').map(r => r.name)
    active?.postMessage({ keep: files.filter(url => url.startsWith(`${siteUrl()}assets/`)) })
  } catch {
    // 켜지 못해도 인터넷이 있으면 그대로 쓸 수 있다
  }
}
