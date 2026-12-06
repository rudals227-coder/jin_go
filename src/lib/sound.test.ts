import { installAudioUnlock } from './sound'

class FakeCtx {
  static instances: FakeCtx[] = []
  state: AudioContextState = 'suspended'
  resume = vi.fn(async () => { this.state = 'running' })
  constructor() { FakeCtx.instances.push(this) }
}

afterEach(() => { vi.unstubAllGlobals(); FakeCtx.instances = [] })

it('resumes audio on a later touch after iOS suspends it in the background', () => {
  vi.stubGlobal('AudioContext', FakeCtx)
  const target = new EventTarget()
  const uninstall = installAudioUnlock(target)
  target.dispatchEvent(new Event('pointerdown'))
  const ctx = FakeCtx.instances[0]
  expect(ctx.resume).toHaveBeenCalledTimes(1)
  ctx.state = 'suspended' // app was backgrounded
  target.dispatchEvent(new Event('pointerdown'))
  expect(ctx.resume).toHaveBeenCalledTimes(2)
  expect(FakeCtx.instances).toHaveLength(1)
  uninstall()
})
