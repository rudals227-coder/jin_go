import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { createProfile, deleteProfile, MAX_PROFILES, ProfileError, renameProfile } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

export const AVATARS = ['🐯', '🐻', '🐰', '🦊', '🐼', '🐸', '🐧', '🦁']

function errorText(e: unknown): string {
  if (e instanceof ProfileError) return e.code === 'limit' ? `프로필은 ${MAX_PROFILES}개까지 만들 수 있어요` : '이름을 입력해 주세요'
  return '저장하지 못했어요'
}

export default function ProfilePicker() {
  const { profile, profiles, ready, select, refresh } = useCurrentProfile()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0])
  const [editing, setEditing] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const choose = async (id: string) => {
    await select(id)
    navigate('/home')
  }
  const add = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await createProfile(name, avatar)
      setAdding(false); setName(''); setAvatar(AVATARS[0]); setError(null)
      await refresh()
    } catch (err) { setError(errorText(err)) }
  }
  const rename = async (e: FormEvent, id: string) => {
    e.preventDefault()
    try {
      await renameProfile(id, editName)
      setEditing(null); setError(null)
      await refresh()
    } catch (err) { setError(errorText(err)) }
  }
  const remove = async (id: string, pname: string) => {
    if (!window.confirm(`"${pname}" 프로필과 기록을 지울까요?`)) return
    await deleteProfile(id)
    await refresh()
  }

  if (!ready) return null
  return (
    <main className="screen">
      <h1>누가 둘까요?</h1>
      <ul className="profile-list">
        {profiles.map(p => (
          <li key={p.id} className={`profile-card${profile?.id === p.id ? ' selected' : ''}`}>
            {editing === p.id ? (
              <form className="row" onSubmit={e => rename(e, p.id)}>
                <input aria-label="새 이름" value={editName} maxLength={12} autoFocus
                  onChange={e => setEditName(e.target.value)} />
                <button type="submit">저장</button>
                <button type="button" onClick={() => setEditing(null)}>취소</button>
              </form>
            ) : (
              <>
                <button className="profile-main" onClick={() => choose(p.id)}>
                  <span className="avatar" aria-hidden>{p.avatar}</span> {p.name}
                </button>
                <div className="row">
                  <button className="small" aria-label={`${p.name} 이름 변경`}
                    onClick={() => { setEditing(p.id); setEditName(p.name) }}>이름 변경</button>
                  <button className="small danger" aria-label={`${p.name} 삭제`}
                    onClick={() => remove(p.id, p.name)}>삭제</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {adding ? (
        <form className="add-form" onSubmit={add}>
          <label>이름 <input aria-label="이름" value={name} maxLength={12} autoFocus
            onChange={e => setName(e.target.value)} /></label>
          <div className="avatars" role="radiogroup" aria-label="아바타">
            {AVATARS.map(a => (
              <button type="button" key={a} role="radio" aria-checked={a === avatar}
                className={a === avatar ? 'avatar-pick on' : 'avatar-pick'} onClick={() => setAvatar(a)}>{a}</button>
            ))}
          </div>
          <div className="row">
            <button type="submit" className="primary">만들기</button>
            <button type="button" onClick={() => { setAdding(false); setError(null) }}>취소</button>
          </div>
        </form>
      ) : profiles.length < MAX_PROFILES ? (
        <button className="primary" onClick={() => setAdding(true)}>+ 프로필 추가</button>
      ) : null}
      {error ? <p className="error" role="alert">{error}</p> : null}
    </main>
  )
}
