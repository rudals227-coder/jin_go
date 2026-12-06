import { josa } from './korean'

it('picks 이/가 by the final consonant', () => {
  expect(josa('아이', '이', '가')).toBe('아이가')
  expect(josa('민준', '이', '가')).toBe('민준이')
})
it('picks 과/와 by the final consonant', () => {
  expect(josa('아빠', '과', '와')).toBe('아빠와')
  expect(josa('엄마랑민준', '과', '와')).toBe('엄마랑민준과')
})
it('falls back to the combined form for non-Hangul endings', () => {
  expect(josa('Tom', '이', '가')).toBe('Tom이(가)')
})
