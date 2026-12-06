import type { ProfileSettings } from '../lib/storage/db'

/** Board aids for a practice stage: 'auto' means atari warning on stages 1-3, liberties on 1-2. */
export function resolveDisplay(s: ProfileSettings, stage: number): { atari: boolean; liberties: boolean } {
  const pick = (mode: ProfileSettings['atari'], auto: boolean) => (mode === 'auto' ? auto : mode === 'on')
  return { atari: pick(s.atari, stage <= 3), liberties: pick(s.liberties, stage <= 2) }
}
