export function isStandalone(): boolean {
  const mq = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches
  return mq || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export async function requestPersist(): Promise<boolean> {
  const storage = navigator.storage
  if (!storage?.persist) return false
  try {
    return await storage.persist()
  } catch {
    return false
  }
}
