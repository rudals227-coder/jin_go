/**
 * Appends the particle that fits the word's last syllable: `withFinal` after a final consonant
 * (이, 과, 을), `withoutFinal` otherwise (가, 와, 를). Non-Hangul endings get "이(가)" style.
 */
export function josa(word: string, withFinal: string, withoutFinal: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  if (code < 0 || code > 11171) return `${word}${withFinal}(${withoutFinal})`
  return word + (code % 28 ? withFinal : withoutFinal)
}
