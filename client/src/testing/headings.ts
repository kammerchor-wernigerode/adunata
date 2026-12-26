import { onTestFinished } from 'vitest'

export function recordHeadings() {
  const headings: string[] = []
  function record() {
    const text = document.querySelector('main h1')?.textContent
    if (text && text !== headings.at(-1)) headings.push(text)
  }
  record()
  const observer = new MutationObserver(record)
  observer.observe(document.body, { subtree: true, childList: true, characterData: true })
  onTestFinished(() => observer.disconnect())
  return headings
}
