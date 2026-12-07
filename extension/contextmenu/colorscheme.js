const schemestoragekey = 'visbug-color-scheme';
const defaultcolorscheme = 'auto';

const scheme_option = [
  'auto',
  'light',
  'dark',
]

const colorschemestate = {
  mode: defaultcolorscheme
}

var platform = typeof browser === 'undefined'
  ? chrome
  : browser

const sendColorScheme = () => {
  platform.tabs.query({active: true, currentWindow: true}, ([tab]) => {
    if (!tab || !tab.id) return
    try {
      const p = platform.tabs.sendMessage(tab.id, {
        action: 'COLOR_SCHEME',
        params: {mode: colorschemestate.mode},
      }, () => { void platform.runtime?.lastError })
      if (p && typeof p.catch === 'function') p.catch(() => {})
    } catch (_) {}
  })
}

export const getColorScheme = (shouldSend = true) => {
  platform.storage.sync.get([schemestoragekey], value => {
    let found_value = value[schemestoragekey];

    // first run
    if (!found_value) {
      found_value = defaultcolorscheme;
      platform.storage.sync.set({ [schemestoragekey]: defaultcolorscheme });
    }

    // update checked state of scheme contextmenu radio list
    scheme_option.forEach(option => {
      platform.contextMenus.update(option, {
        checked: option === found_value
      }, () => { void platform.runtime?.lastError })
    })

    // send user preference only when active tab has ShowToAI injected
    colorschemestate.mode = found_value
    if (shouldSend) sendColorScheme()

    return found_value
  })
}

// load synced scheme choice on startup without sending to uninjected tabs
getColorScheme(false)

platform.contextMenus.create({
  id:     'color-scheme',
  title:  'Theme',
  contexts: ['all'],
}, () => { void platform.runtime?.lastError })

scheme_option.forEach(option => {
  platform.contextMenus.create({
    id:       option,
    parentId: 'color-scheme',
    title:    ' '+option,
    checked:  false,
    type:     'radio',
    contexts: ['all'],
  }, () => { void platform.runtime?.lastError })
})

platform.contextMenus.onClicked.addListener(({parentMenuItemId, menuItemId}, tab) => {
  if (parentMenuItemId !== 'color-scheme') return

  platform.storage.sync.set({[schemestoragekey]: menuItemId})
  colorschemestate.mode = menuItemId

  sendColorScheme()
})
