import { describe, expect, it } from 'vitest'
import { holdsInvisibleCharacter, trimmed } from './invisibleCharacter'

function codePoint(character: string) {
  return `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`
}

describe('invisible characters as the server counts them', () => {
  it.each(
    ['\u0007', '\u00a0', '\u00ad', '\u200b', '\u202a', '\u202c', '\u2800', '\u3164', '\ufe0f', '\ufeff', '\u{1d159}', '\u{e0041}'].map((character) => [codePoint(character), character]),
  )('finds %s', (_, character) => {
    expect(holdsInvisibleCharacter(`a${character}b`)).toBe(true)
  })

  it.each(['ä', 'é', 'ß', 'я', '漢'])('leaves %s alone', (character) => {
    expect(holdsInvisibleCharacter(character)).toBe(false)
  })

  it.each(['\u200bada@example.org', 'ada\u200b@example.org', 'ada@exam\u200bple.org', 'ada@example.org\u200b'])('finds a zero width space at every position of an address', (address) => {
    expect(holdsInvisibleCharacter(address)).toBe(true)
  })
})

describe('white space as the server drops it', () => {
  it('goes away at both ends and stays inside, and U+FEFF is none', () => {
    expect(trimmed('\u0085 \ufeffa \u00a0 b\u00a0\n')).toBe('\ufeffa \u00a0 b')
    expect(trimmed(' \u00a0 ')).toBe('')
  })
})
