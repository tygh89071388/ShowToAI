var platform = typeof browser === 'undefined'
  ? chrome
  : browser

// locale bridge: the toolbar runs in the page world and cannot reach
// chrome.storage. The user-level preference is handed off by priming the
// page's localStorage BEFORE the bundle loads (i18n reads it at module
// init), so the first render is already in the right language — no
// dependence on custom-element upgrade timing. The MutationObserver
// mirrors later 🌐 toggles back into extension storage.
const boot = async () => {
  let stored = null
  try {
    const items = await platform.storage.local.get('visbug-locale')
    stored = items && items['visbug-locale']
  } catch (_) {}

  if (stored) {
    try { localStorage.setItem('visbug-locale', stored) } catch (_) {}
  }

  const script = document.createElement('script')
  script.type = 'module'
  script.setAttribute('data-showtoai-script', 'true')
  script.src = platform.runtime.getURL('toolbar/bundle.min.js')
  document.body.appendChild(script)

  const visbug = document.createElement('vis-bug')

  const src_path = platform.runtime.getURL(`tuts/guides.gif`)
  visbug.setAttribute('tutsBaseURL', src_path.slice(0, src_path.lastIndexOf('/')))
  if (stored) visbug.setAttribute('locale', stored)

  new MutationObserver(() => {
    const locale = visbug.getAttribute('locale')
    if (locale) platform.storage.local.set({ 'visbug-locale': locale })
  }).observe(visbug, { attributes: true, attributeFilter: ['locale'] })

  document.body.prepend(visbug)

  platform.runtime.onMessage.addListener(request => {
    if (request.action === 'COLOR_MODE')
      visbug.setAttribute('color-mode', request.params.mode)
    else if (request.action === 'COLOR_SCHEME')
      visbug.setAttribute("color-scheme", request.params.mode)
  })
}

boot()
