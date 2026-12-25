import type { ReactNode } from 'react'
import { usePortraitTurn } from '../lib/portrait'

/** Shows the whole app portrait, however the iPad is held. */
export function Portrait({ children }: { children: ReactNode }) {
  const turn = usePortraitTurn()
  return (
    <div data-testid="turn" data-turn={turn} className={`turn${turn ? ' turned' : ''}`}
      style={turn ? { transform: `translate(-50%, -50%) rotate(${turn}deg)` } : undefined}>
      <div className="turn-scroll">{children}</div>
    </div>
  )
}
