export function entryUrl(script: string, origin: string): string | undefined {
  const url = new URL(script, origin)
  if (url.origin !== origin || !url.pathname.endsWith('/plugin/smx/javascript')) return
  return new URL('assets/index.html', url).href
}

export function installEntry(href: string) {
  const link = document.createElement('a')
  link.textContent = 'SMX'
  link.title = 'Stash Metadata Extended'
  link.href = href
  link.className = 'nav-link text-primary'
  link.id = 'smx-entry'
  function sync() {
    const brand = document.querySelector('.navbar-brand')
    if (brand && !link.isConnected) brand.after(link)
  }
  const observer = new MutationObserver(sync)
  observer.observe(document.body, { childList: true, subtree: true })
  sync()
  return () => { observer.disconnect(); link.remove() }
}
