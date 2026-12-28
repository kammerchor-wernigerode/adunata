export function plain(text: string | null | undefined): string | undefined {
  return text?.replaceAll(/\s/g, ' ').replaceAll('\u2060', '')
}
