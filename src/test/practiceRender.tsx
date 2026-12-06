import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { createProfile, recordSolve, updateAppSettings } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'

function Puzzle() {
  const { stage, n } = useParams()
  return <p>PUZZLE {stage}-{n}</p>
}
function Grid() {
  const { stage } = useParams()
  return <p>GRID {stage}</p>
}
function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

/** Renders `routes` (the screens under test) plus stand-ins for every other practice route. */
export function renderAt(path: string, routes: ReactElement) {
  return render(
    <ProfileProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          {routes}
          <Route path="/" element={<p>PICKER</p>} />
          <Route path="/home" element={<p>HOME</p>} />
          <Route path="/practice" element={<p>PRACTICE</p>} />
          <Route path="/practice/:stage" element={<Grid />} />
          <Route path="/practice/:stage/:n" element={<Puzzle />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </ProfileProvider>,
  )
}

export async function kid() {
  const p = await createProfile('아이', '🐯')
  await updateAppSettings({ lastProfileId: p.id })
  return p
}

export async function solve(profileId: string, ids: string[], opts: { hint?: boolean } = {}) {
  for (const id of ids) await recordSolve(profileId, id, { wrongTries: 0, usedHint: !!opts.hint, timeMs: 1 })
}

export const ids = (stage: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `s${stage}-${String(from + i).padStart(2, '0')}`)
