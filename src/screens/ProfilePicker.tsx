import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { Profile } from '../lib/storage/db'
import { createProfile, deleteProfile, MAX_PROFILES, ProfileError, renameProfile, setProfileAvatar } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

export const AVATARS = ['🐯', '🐻', '🐰', '🦊', '🐼', '🐸', '🐧', '🦁']

function errorText(e: unknown): string {
  if (e instanceof ProfileError) return e.code === 'limit' ? `프로필은 ${MAX_PROFILES}개까지 만들 수 있어요` : '이름을 입력해 주세요'
  return '저장하지 못했어요'
}

type Editor = { kind: 'add' } | { kind: 'edit'; profile: Profile }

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

function ProfileEditor({ editor, used, onClose, onSaved }: {
  editor: Editor; used: string[]; onClose(): void; onSaved(): Promise<void>
}) {
  const initial = editor.kind === 'edit' ? editor.profile : null
  const [name, setName] = useState(initial?.name ?? '')
  const [startAvatar] = useState(initial?.avatar ?? AVATARS.find(a => !used.includes(a)) ?? AVATARS[0])
  const [avatar, setAvatar] = useState(startAvatar)
  const [error, setError] = useState<string | null>(null)
  const changed = name !== (initial?.name ?? '') || avatar !== startAvatar
  // A tap outside only closes an untouched sheet, so a stray tap (e.g. to hide the keyboard) loses nothing.
  const onBackdrop = () => { if (!changed) onClose() }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    try {
      if (initial) {
        await renameProfile(initial.id, name)
        if (avatar !== initial.avatar) await setProfileAvatar(initial.id, avatar)
      } else {
        await createProfile(name, avatar)
      }
      await onSaved()
    } catch (err) { setError(errorText(err)) }
  }

  return (
    <div className="sheet-backdrop" data-testid="sheet-backdrop" onClick={onBackdrop}>
      <form className="sheet" onSubmit={save} onClick={e => e.stopPropagation()}>
        <h2>{initial ? '프로필 바꾸기' : '새 프로필'}</h2>
        {/* A new profile needs a name first; editing often only changes the animal, so no keyboard. */}
        <input aria-label="이름" placeholder="이름" value={name} maxLength={12} autoFocus={!initial}
          onChange={e => setName(e.target.value)} />
        <div className="avatars" role="radiogroup" aria-label="동물">
          {AVATARS.map(a => (
            <button type="button" key={a} role="radio" aria-label={a} aria-checked={a === avatar}
              className="avatar-pick" onClick={() => setAvatar(a)}>{a}</button>
          ))}
        </div>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <div className="row">
          <button type="button" onClick={onClose}>취소</button>
          <button type="submit" className="primary">저장</button>
        </div>
      </form>
    </div>
  )
}
