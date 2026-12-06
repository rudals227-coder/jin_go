import { isStandalone, requestPersist } from './pwa'

const nav = navigator as Navigator & { standalone?: boolean }

afterEach(() => {
  delete nav.standalone
  delete (navigator as { storage?: unknown }).storage
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('is not standalone in a plain browser tab', () => {
  expect(isStandalone()).toBe(false)
})
it('detects standalone via navigator.standalone', () => {
  nav.standalone = true
  expect(isStandalone()).toBe(true)
})
it('detects standalone via display-mode media query', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(display-mode: standalone)' }) as MediaQueryList)
  expect(isStandalone()).toBe(true)
})
it('requestPersist returns false when unsupported', async () => {
  Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true })
  expect(await requestPersist()).toBe(false)
})
it('requestPersist returns what the browser grants', async () => {
  Object.defineProperty(navigator, 'storage', { value: { persist: async () => true }, configurable: true })
  expect(await requestPersist()).toBe(true)
})
