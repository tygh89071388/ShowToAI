var platform = typeof browser === 'undefined'
  ? chrome
  : browser

var restore = async () => {
  let stored = null
  try {
    const items = await platform.storage.local.get('visbug-locale')
    stored = items && items['visbug-locale']
  } catch (_) {}

  if (stored) {
    try { localStorage.setItem('visbug-locale', stored) } catch (_) {}
  }

  const visbug = document.createElement('vis-bug')
  const src_path = platform.runtime.getURL(`tuts/guides.gif`)

  visbug.setAttribute('tutsBaseURL', src_path.slice(0, src_path.lastIndexOf('/')))
  if (stored) visbug.setAttribute('locale', stored)

  new MutationObserver(() => {
    const locale = visbug.getAttribute('locale')
    if (locale) platform.storage.local.set({ 'visbug-locale': locale })
  }).observe(visbug, { attributes: true, attributeFilter: ['locale'] })

  document.body.prepend(visbug)
}

restore()
