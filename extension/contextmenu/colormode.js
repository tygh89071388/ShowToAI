const storagekey = 'visbug-color-mode'
const defaultcolormode = 'hex'

const color_options = [
  'hsl',
  'hex',
  'rgb',
  // 'hsv',
  // 'lch',
  // 'lab',
  // 'hcl',
  // 'cmyk',
  // 'gl',
  // 'as authored',
]

const colormodestate = {
  mode: defaultcolormode
}

var platform = typeof browser === 'undefined'
  ? chrome
  : browser

const sendColorMode = () => {
  platform.tabs.query({active: true, currentWindow: true}, ([tab]) => {
    if (!tab || !tab.id) return
    try {
      const p = platform.tabs.sendMessage(tab.id, {
        action: 'COLOR_MODE',
        params: {mode: colormodestate.mode},
      }, () => { void platform.runtime?.lastError })
      if (p && typeof p.catch === 'function') p.catch(() => {})
    } catch (_) {}
  })
}

export const getColorMode = (shouldSend = true) => {
  platform.storage.sync.get([storagekey], value => {
    let found_value = value[storagekey]

    const is_default = found_value
      ? value[storagekey] === defaultcolormode
      : false

    // first run
    if (!found_value && !is_default) {
      found_value = defaultcolormode
      platform.storage.sync.set({[storagekey]: defaultcolormode})
    }

    // migrate old choices
    if (found_value === 'hsla') {
      found_value = 'hsl'
      platform.storage.sync.set({[storagekey]: found_value})
    }
    if (found_value === 'rgba') {
      found_value = 'rgb'
      platform.storage.sync.set({[storagekey]: found_value})
    }

    // update checked state of color contextmenu radio list
    color_options.forEach(option => {
      platform.contextMenus.update(option, {
        checked: option === found_value
      }, () => { void platform.runtime?.lastError })
    })

    // send user preference only when active tab has ShowToAI injected
    colormodestate.mode = found_value
    if (shouldSend) sendColorMode()

    return found_value
  })
}

// load synced color choice on startup without sending to uninjected tabs
getColorMode(false)

platform.contextMenus.create({
  id:     'color-mode',
  title:  'Colors',
  contexts: ['all'],
}, () => { void platform.runtime?.lastError })

color_options.forEach(option => {
  platform.contextMenus.create({
    id:       option,
    parentId: 'color-mode',
    title:    ' '+option,
    checked:  false,
    type:     'radio',
    contexts: ['all'],
  }, () => { void platform.runtime?.lastError })
})

platform.contextMenus.onClicked.addListener(({parentMenuItemId, menuItemId}, tab) => {
  if (parentMenuItemId !== 'color-mode') return

  platform.storage.sync.set({[storagekey]: menuItemId})
  colormodestate.mode = menuItemId

  sendColorMode()
})
