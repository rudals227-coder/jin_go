import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ProfileEditor, type Editor } from '../components/ProfileEditor'
import type { Profile } from '../lib/storage/db'
import { deleteProfile, MAX_PROFILES } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

export default function ProfilePicker() {
  const { profile, profiles, ready, select, refresh } = useCurrentProfile()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(params.get('edit') === '1')
  const [editor, setEditor] = useState<Editor | null>(null)

  if (!ready) return null
  const inEdit = editing && profiles.length > 0

  const choose = async (p: Profile) => {
    if (inEdit) { setEditor({ kind: 'edit', profile: p }); return }
    await select(p.id)
    navigate('/home')
  }
  const remove = async (p: Profile) => {
    if (!window.confirm(`"${p.name}" 프로필과 기록을 지울까요?`)) return
    await deleteProfile(p.id)
    await refresh()
  }

  return (
    <main className="screen picker">
      <header className="picker-top">
        {profiles.length > 0 ? (
          <button type="button" className={`corner${inEdit ? ' on' : ''}`} onClick={() => setEditing(e => !e)}>
            {inEdit ? '완료' : '✎ 편집'}
          </button>
        ) : null}
        <h1>{inEdit ? '프로필 편집' : '누가 할까요?'}</h1>
      </header>

      <ul className="card-grid">
        {profiles.map(p => (
          <li key={p.id} className="card-slot">
            <button type="button" className={`pcard${!inEdit && profile?.id === p.id ? ' last' : ''}`}
              onClick={() => choose(p)}>
              <span className="face" aria-hidden>{p.avatar}</span>
              <span className="pname">{p.name}</span>
            </button>
            {inEdit ? (
              <>
                <button type="button" className="badge edit" aria-label={`${p.name} 바꾸기`}
                  onClick={() => setEditor({ kind: 'edit', profile: p })}>✎</button>
                <button type="button" className="badge del" aria-label={`${p.name} 지우기`}
                  onClick={() => remove(p)}>✕</button>
              </>
            ) : null}
          </li>
        ))}
        {!inEdit && profiles.length < MAX_PROFILES ? (
          <li className="card-slot">
            <button type="button" className="pcard add" onClick={() => setEditor({ kind: 'add' })}>
              <span className="face" aria-hidden>＋</span>
              <span className="pname">추가</span>
            </button>
          </li>
        ) : null}
      </ul>
      {!inEdit && profiles.length > 0 ? <p className="hint center">눌러서 시작</p> : null}
      {inEdit ? <p className="hint center">✎ 이름·동물 바꾸기 · ✕ 지우기</p> : null}

      {editor ? (
        <ProfileEditor editor={editor} used={profiles.map(p => p.avatar)} onClose={() => setEditor(null)} onSaved={async () => {
          setEditor(null)
          await refresh()
        }} />
      ) : null}
    </main>
  )
}
