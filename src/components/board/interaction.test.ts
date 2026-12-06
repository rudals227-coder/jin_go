import { initialInteraction, onPointerCancel, onPointerMove, onPointerUp } from './interaction'

const P = { x: 1, y: 1 }, Q = { x: 2, y: 2 }

describe('interaction', () => {
  it('commits on release when double tap is off', () => {
    expect(onPointerUp(onPointerMove(initialInteraction, P), P, false).commit).toEqual(P)
  })
  it('needs two taps on the same point when double tap is on', () => {
    const a = onPointerUp(initialInteraction, P, true)
    expect(a.commit).toBeNull(); expect(a.state.pending).toEqual(P)
    const b = onPointerUp(a.state, Q, true)
    expect(b.commit).toBeNull(); expect(b.state.pending).toEqual(Q)
    expect(onPointerUp(b.state, Q, true).commit).toEqual(Q)
  })
  it('release off the board commits nothing and clears hover', () => {
    const r = onPointerUp(onPointerMove(initialInteraction, P), null, false)
    expect(r.commit).toBeNull(); expect(r.state.hover).toBeNull()
  })
  it('cancel clears hover but keeps pending', () => {
    const s = onPointerCancel({ hover: P, pending: Q })
    expect(s).toEqual({ hover: null, pending: Q })
  })
})
