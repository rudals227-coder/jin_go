import { useEffect, useState } from 'react'
import { isStandalone } from '../lib/pwa'
import { getAppSettings, updateAppSettings } from '../lib/storage/repo'

export default function InstallGuide() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (isStandalone()) return
    let alive = true
    void getAppSettings().then(s => { if (alive && !s.installGuideDismissed) setShow(true) })
    return () => { alive = false }
  }, [])

  if (!show) return null
  return (
    <aside className="install-guide" role="note">
      <p>공유 버튼 → '홈 화면에 추가'로 설치하면 기록이 안전하게 보관돼요</p>
      <div className="row">
        <button className="small" onClick={() => setShow(false)}>닫기</button>
        <button className="small" onClick={() => {
          setShow(false)
          void updateAppSettings({ installGuideDismissed: true })
        }}>다시 보지 않기</button>
      </div>
    </aside>
  )
}
