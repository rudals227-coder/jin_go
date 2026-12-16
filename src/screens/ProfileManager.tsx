import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ProfileEditor, type Editor } from '../components/ProfileEditor'
import type { Profile } from '../lib/storage/db'
import { deleteProfile, MAX_PROFILES } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

export default function ProfileManager() {
  const { profiles, ready, refresh } = useCurrentProfile()
  const navigate = useNavigate()
  const location = useLocation()
  const [editor, setEditor] = useState<Editor | null>(null)

  if (!ready) return null
  // 'default' means this was the first page of this history (opened directly or after a reload).
  const back = () => (location.key === 'default' ? navigate('/home') : navigate(-1))
  const remove = async (p: Profile) => {
    if (!window.confirm(`"${p.name}" 프로필과 기록을 지울까요?`)) return
    await deleteProfile(p.id)
    await refresh()
  }

  return (
    <main className="screen picker">
      <header className="top">
        <button type="button" className="back-btn" onClick={back}>← 돌아가기</button>
        <h1>프로필 관리</h1>
      </header>

      <ul className="card-grid">
        {profiles.map(p => (
          <li key={p.id} className="card-slot">
            <button type="button" className="pcard" onClick={() => setEditor({ kind: 'edit', profile: p })}>
              <span className="face" aria-hidden>{p.avatar}</span>
              <span className="pname">{p.name}</span>
            </button>
            <button type="button" className="badge edit" aria-label={`${p.name} 바꾸기`}
              onClick={() => setEditor({ kind: 'edit', profile: p })}>✎</button>
            <button type="button" className="badge del" aria-label={`${p.name} 지우기`}
              onClick={() => remove(p)}>✕</button>
          </li>
        ))}
        {profiles.length < MAX_PROFILES ? (
          <li className="card-slot">
            <button type="button" className="pcard add" onClick={() => setEditor({ kind: 'add' })}>
              <span className="face" aria-hidden>＋</span>
              <span className="pname">추가</span>
            </button>
          </li>
        ) : null}
      </ul>
      {profiles.length > 0 ? <p className="hint center">✎ 이름·동물 바꾸기 · ✕ 지우기</p> : null}

      {editor ? (
        <ProfileEditor editor={editor} used={profiles.map(p => p.avatar)} onClose={() => setEditor(null)} onSaved={async () => {
          setEditor(null)
          await refresh()
        }} />
      ) : null}
    </main>
  )
}
