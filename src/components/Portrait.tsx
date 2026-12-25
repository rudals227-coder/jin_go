import { useEffect, useState, type ReactNode } from 'react'
import { usePortraitTurn } from '../lib/portrait'

// Longer than the .launching animation, even if the page turns sideways a moment after opening.
const LAUNCH_MS = 1000

/** Shows the whole app portrait, however the iPad is held. */
export function Portrait({ children }: { children: ReactNode }) {
  const turn = usePortraitTurn()
  const [launching, setLaunching] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setLaunching(false), LAUNCH_MS)
    return () => clearTimeout(t)
  }, [])
  return (
    <div data-testid="turn" data-turn={turn} className={`turn${turn ? ' turned' : ''}${launching ? ' launching' : ''}`}
      style={turn ? { transform: `translate(-50%, -50%) rotate(${turn}deg)` } : undefined}>
      <div className="turn-scroll">{children}</div>
    </div>
  )
}
