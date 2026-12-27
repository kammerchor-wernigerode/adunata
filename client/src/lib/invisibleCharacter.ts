const invisibleCharacter = /[\p{Cc}\p{Cf}\p{White_Space}\p{Default_Ignorable_Code_Point}\u{2800}\u{1D159}]/u

export function holdsInvisibleCharacter(text: string): boolean {
  return invisibleCharacter.test(text)
}

export function trimmed(text: string): string {
  return text.replace(/^\p{White_Space}+|(?<!\p{White_Space})\p{White_Space}+$/gu, '')
}
