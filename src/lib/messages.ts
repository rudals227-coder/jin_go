import type { IllegalReason } from '@engine'

export const START_FAILED = '시작하지 못했어요. 다시 눌러 주세요'

export function illegalMessage(r: IllegalReason): string | null {
  if (r === 'suicide') return '자충수라 둘 수 없어요'
  if (r === 'ko') return '패: 한 수 쉬고 따낼 수 있어요'
  return null
}
