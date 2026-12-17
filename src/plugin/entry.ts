import { entryUrl, installEntry } from './navigation'

const host = window as Window & {smxDispose?: () => void}
const script = document.currentScript
if (script instanceof HTMLScriptElement) {
  const href = entryUrl(script.src, location.origin)
  if (href) {
    host.smxDispose?.()
    host.smxDispose = installEntry(href)
  }
}
