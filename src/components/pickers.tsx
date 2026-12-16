import type { ReactNode } from 'react'

/** On/off pill button. */
export function Pill({ on, onToggle, children }: { on: boolean; onToggle(): void; children: ReactNode }) {
  return (
    <button type="button" className="pill" aria-pressed={on} onClick={onToggle}>{children}</button>
  )
}
