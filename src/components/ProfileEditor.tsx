import { useState, type FormEvent } from 'react'
import type { Profile } from '../lib/storage/db'
import { createProfile, MAX_PROFILES, ProfileError, renameProfile, setProfileAvatar } from '../lib/storage/repo'

export const AVATARS = ['🐯', '🐻', '🐰', '🦊', '🐼', '🐸', '🐧', '🦁']

function errorText(e: unknown): string {
  if (e instanceof ProfileError) return e.code === 'limit' ? `프로필은 ${MAX_PROFILES}개까지 만들 수 있어요` : '이름을 입력해 주세요'
  return '저장하지 못했어요'
}

export type Editor = { kind: 'add' } | { kind: 'edit'; profile: Profile }

/** Sheet for creating or editing a profile. onSaved gets the new profile, or null after an edit. */
export function ProfileEditor({ editor, used, onClose, onSaved }: {
  editor: Editor; used: string[]; onClose(): void; onSaved(created: Profile | null): Promise<void>
}) {
  const initial = editor.kind === 'edit' ? editor.profile : null
  const [name, setName] = useState(initial?.name ?? '')
  const [startAvatar] = useState(initial?.avatar ?? AVATARS.find(a => !used.includes(a)) ?? AVATARS[0])
  const [avatar, setAvatar] = useState(startAvatar)
  const [error, setError] = useState<string | null>(null)
  // Blocks a second tap on 저장 from creating the profile twice.
  const [saving, setSaving] = useState(false)
  const changed = name !== (initial?.name ?? '') || avatar !== startAvatar
  // A tap outside only closes an untouched sheet, so a stray tap (e.g. to hide the keyboard) loses nothing.
  const onBackdrop = () => { if (!changed) onClose() }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      let created: Profile | null = null
      if (initial) {
        await renameProfile(initial.id, name)
        if (avatar !== initial.avatar) await setProfileAvatar(initial.id, avatar)
      } else {
        created = await createProfile(name, avatar)
      }
      await onSaved(created)
    } catch (err) { setError(errorText(err)); setSaving(false) }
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
          <button type="submit" className="primary" disabled={saving}>저장</button>
        </div>
      </form>
    </div>
  )
}
