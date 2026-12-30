export function longest(texts: string[]): string {
  return texts.reduce((longer, text) => (text.length > longer.length ? text : longer), '')
}
