import type { ReactNode } from 'react'
import type { Profile } from '../lib/storage/db'

/** A row of big face buttons; exactly one is chosen. */
export function FacePicker({ label, profiles, value, onChange, lead }: {
  label: string; profiles: Profile[]; value: string; onChange(id: string): void; lead?: ReactNode
}) {
  return (
    <div className="face-picker">
      {lead}
      <div className="face-row" role="radiogroup" aria-label={label}>
        {profiles.map(p => (
          <button key={p.id} type="button" role="radio" aria-checked={p.id === value}
            className="face-btn" onClick={() => onChange(p.id)}>
            <span className="face" aria-hidden>{p.avatar}</span>
            <span className="face-name">{p.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Numbered circles 1..max; the chosen count and everything below it are filled. */
export function DotPicker({ label, value, onChange, max = 5 }: {
  label: string; value: number; onChange(n: number): void; max?: number
}) {
  return (
    <div className="dot-row" role="radiogroup" aria-label={label}>
      {Array.from({ length: max }, (_, i) => i + 1).map(n => (
        <button key={n} type="button" role="radio" aria-checked={n === value}
          className={`dot${n <= value ? ' filled' : ''}`} onClick={() => onChange(n)}>{n}</button>
      ))}
    </div>
  )
}

/** On/off pill button. */
export function Pill({ on, onToggle, children }: { on: boolean; onToggle(): void; children: ReactNode }) {
  return (
    <button type="button" className="pill" aria-pressed={on} onClick={onToggle}>{children}</button>
  )
}
