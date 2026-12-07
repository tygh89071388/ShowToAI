const STORAGE_KEY = 'visbug-locale'
const SUPPORTED_LOCALES = ['zh-TW', 'en']
const DEFAULT_LOCALE = 'zh-TW'

const messages = {
  'zh-TW': {
    'tool.guides.label': '輔助線',
    'tool.guides.desc': '驗證對齊與測量距離',
    'tool.guides.hover': '元素輔助線',
    'tool.guides.hoverHint': '懸停',
    'tool.guides.measure': '測量',
    'tool.guides.measureHint': '點擊 + 懸停',
    'tool.guides.measureMulti': '測量多個',
    'tool.guides.measureMultiHint': 'shift + 點擊',
    'tool.guides.clear': '清除',
    'tool.guides.clearHint': 'esc',

    'tool.inspector.label': '檢視',
    'tool.inspector.desc': '檢視元素的常用樣式',
    'tool.inspector.pin': '釘選',
    'tool.inspector.pinHint': '點擊',
    'tool.inspector.pinMulti': '釘選多個',
    'tool.inspector.pinMultiHint': 'shift + 點擊',
    'tool.inspector.movePanel': '移動面板',
    'tool.inspector.movePanelHint': '拖曳標題區域',

    'tool.accessibility.label': '無障礙',
    'tool.accessibility.desc': '檢視屬性與對比度合規',

    'tool.position.label': '定位',
    'tool.position.desc': '抓取元素並放置到任意位置',
    'tool.position.nudge': '微調',
    'tool.position.nudgeHint': '◀ ▶ ▲ ▼',
    'tool.position.drag': '拖曳',
    'tool.position.dragHint': '點擊並拖曳',
    'tool.position.restore': '復原上一步',
    'tool.position.clearStyles': '清除套用樣式',

    'tool.margin.label': '外距',
    'tool.margin.desc': '調整元素外部間距',
    'tool.margin.inc': '增加外距',
    'tool.margin.dec': '減少外距',
    'tool.margin.both': '四邊同時',
    'tool.tutorial': '教學',
    'tool.tutorialHint': 'shift + /',

    'tool.padding.label': '內距',
    'tool.padding.desc': '調整元素內部間距',
    'tool.padding.inc': '增加內距',
    'tool.padding.dec': '減少內距',
    'tool.padding.both': '四邊同時',

    'tool.align.label': '彈性排版',
    'tool.align.desc': '調整 Flexbox 排版',
    'tool.align.row': '橫排',
    'tool.align.col': '直排',
    'tool.align.alignment': '對齊',
    'tool.align.distribute': '分佈',
    'tool.align.order': '排序',
    'tool.align.wrap': '換行',

    'tool.move.label': '移動',
    'tool.move.desc': '調整元素在結構中的位置',
    'tool.move.sibling': '同層移動',
    'tool.move.siblingHintA': '點擊容器 ⇒ 拖曳子元素',
    'tool.move.siblingHintB': '◀ ▶',
    'tool.move.outOf': '移出上層',
    'tool.move.intoChild': '移入下層',

    'tool.hueshift.label': '色相',
    'tool.hueshift.desc': '調整色相、飽和度、亮度',
    'tool.hueshift.sat': '飽和度',
    'tool.hueshift.lum': '亮度',
    'tool.hueshift.hue': '色相',
    'tool.hueshift.alpha': '透明度',

    'tool.rotate.label': '旋轉',
    'tool.rotate.desc': '旋轉元素角度',
    'tool.rotate.one': '旋轉 1°',
    'tool.rotate.fifteen': '旋轉 15°',
    'tool.sizing.label': '尺寸',
    'tool.sizing.desc': '調整區塊寬度與圖片裁切方式',
    'tool.sizing.width': '寬度 ±5%',
    'tool.sizing.widthFine': '寬度 ±1%',
    'tool.sizing.fit': '圖片裁切方式',

    'tool.boxshadow.label': '陰影',
    'tool.boxshadow.desc': '調整元素陰影效果',
    'tool.boxshadow.offset': 'X/Y 位移',
    'tool.boxshadow.blur': '模糊',
    'tool.boxshadow.spread': '擴散',
    'tool.boxshadow.alpha': '透明度',

    'tool.font.label': '字型',
    'tool.font.desc': '調整文字樣式',
    'tool.font.size': '大小',
    'tool.font.align': '對齊',
    'tool.font.lineHeight': '行高',
    'tool.font.letterSpacing': '字距',
    'tool.font.weight': '粗細',

    'tool.text.label': '編輯文字',
    'tool.text.desc': '點擊或雙擊文字開始編輯，按 <b>Esc</b> 結束編輯',

    'tool.export.label': '匯出',
    'tool.export.desc': '匯出變更或一鍵複製 AI Prompt',
    'tool.export.openExport': '開啟匯出',
    'tool.export.openHint': '點擊或按 O',
    'tool.export.formats': '格式',
    'tool.export.formatsHint': 'AI Prompt / CSS / JSON / MD',
    'tool.export.undo': '復原上一步',

    'tool.search.label': '搜尋',
    'tool.search.desc': '以 CSS 選擇器搜尋元素，或使用內建指令',

    'tool.language.label': '語言',
    'tool.language.desc': '點擊切換介面語言（繁中／English）',
    'tool.language.current': '目前語言',
    'tool.language.zhTW': '繁體中文',
    'tool.language.en': 'English',
    'tool.language.applyHint': '點擊 🌐 按鈕即可切換語言',
    'tool.language.switched': '介面語言已切換為：繁體中文',
    'preview.iframeHint': '焦點在嵌入式區塊內，點頁面空白處即可恢復快捷鍵',

    'export.title': '匯出變更',
    'export.subtitle': '將 ShowToAI 編輯匯出為 CSS、JSON 或 Markdown',
    'export.cta.css': '匯出 CSS',
    'export.cta.json': '匯出 JSON',
    'export.cta.markdown': '匯出 Markdown',
    'export.cta.copyCss': '複製 CSS',
    'export.cta.close': '關閉',
    'export.empty.title': '尚未記錄到任何變更',
    'export.empty.subtitle': '使用 ShowToAI 編輯頁面後，變更會自動出現在這裡',
    'export.summary.elements': '個元素',
    'export.summary.changes': '筆變更',
    'export.copied': '已複製 CSS 到剪貼簿',

    'hotkeymap.add': '增加',
    'hotkeymap.subtract': '減少',
    'hotkeymap.to': '到',
    'hotkeymap.from': '從',
    'hotkeymap.top': '上邊',
    'hotkeymap.bottom': '下邊',
    'hotkeymap.left': '左邊',
    'hotkeymap.right': '右邊',
    'hotkeymap.allSides': '四邊',
    'hotkeymap.arrowKey': '［方向鍵］',
    'hotkeymap.by': '幅度',
    'hotkeymap.tool': '工具',
    'hotkeymap.shortcutHint': '工具快捷鍵',

    'metatip.localMods': '本地修改／行內樣式',
    'move.dragBounds': '拖曳範圍',
    'search.placeholder': '範例：images、.btn、button、text…',

    'export.cta.copyAi': '複製 AI Prompt',
    'export.aiPrompt.intro': '以下是我用 ShowToAI 在網頁上做的視覺修改，請幫我把這些調整轉成可維護的程式碼（CSS / Tailwind / inline style / React，依需求選擇），並指出可改善的地方。',
    'export.aiPrompt.summary': '修改摘要',
    'export.aiPrompt.source': '來源',
    'export.aiPrompt.detailedChanges': '詳細變更',
    'export.aiPrompt.before': '修改前',
    'export.aiPrompt.after': '修改後',
    'export.aiPrompt.diffs': '變更',
    'export.aiPrompt.task': '請你做什麼',
    'export.aiPrompt.taskBody': '1. 對應的 CSS / Tailwind / React snippet\n2. 命名與可重用性的建議\n3. 注意事項（accessibility / RWD / hover state）',
    'export.aiPrompt.copied': '已複製 AI Prompt 到剪貼簿',
    'export.aiPrompt.elementSummary': '個元素，共',
    'export.aiPrompt.changeSummary': '筆變更',
  },
  'en': {
    'tool.guides.label': 'Guides',
    'tool.guides.desc': 'Verify alignment & measure distances',
    'tool.guides.hover': 'Element guides',
    'tool.guides.hoverHint': 'hover',
    'tool.guides.measure': 'Measure',
    'tool.guides.measureHint': 'click + hover',
    'tool.guides.measureMulti': 'Measure multiple',
    'tool.guides.measureMultiHint': 'shift + click',
    'tool.guides.clear': 'Clear',
    'tool.guides.clearHint': 'esc',

    'tool.inspector.label': 'Inspect',
    'tool.inspector.desc': 'Inspect commonly used styles',
    'tool.inspector.pin': 'Pin',
    'tool.inspector.pinHint': 'click',
    'tool.inspector.pinMulti': 'Pin multiple',
    'tool.inspector.pinMultiHint': 'shift + click',
    'tool.inspector.movePanel': 'Move panel',
    'tool.inspector.movePanelHint': 'drag the title area',

    'tool.accessibility.label': 'Accessibility',
    'tool.accessibility.desc': 'Inspect attributes & contrast compliance',

    'tool.position.label': 'Position',
    'tool.position.desc': 'Grab and drop elements anywhere',
    'tool.position.nudge': 'Nudge',
    'tool.position.nudgeHint': '◀ ▶ ▲ ▼',
    'tool.position.drag': 'Drag',
    'tool.position.dragHint': 'click & drag',
    'tool.position.restore': 'Undo last change',
    'tool.position.clearStyles': 'Clear applied styles',

    'tool.margin.label': 'Margin',
    'tool.margin.desc': 'Adjust outer spacing',
    'tool.margin.inc': 'Increase margin',
    'tool.margin.dec': 'Decrease margin',
    'tool.margin.both': 'All four sides',
    'tool.tutorial': 'Tutorial',
    'tool.tutorialHint': 'shift + /',

    'tool.padding.label': 'Padding',
    'tool.padding.desc': 'Adjust inner spacing',
    'tool.padding.inc': 'Increase padding',
    'tool.padding.dec': 'Decrease padding',
    'tool.padding.both': 'All four sides',

    'tool.align.label': 'Align',
    'tool.align.desc': 'Adjust Flexbox layout',
    'tool.align.row': 'Row',
    'tool.align.col': 'Column',
    'tool.align.alignment': 'Alignment',
    'tool.align.distribute': 'Distribute',
    'tool.align.order': 'Order',
    'tool.align.wrap': 'Wrap',

    'tool.move.label': 'Move',
    'tool.move.desc': 'Restructure an element in the DOM',
    'tool.move.sibling': 'Sibling move',
    'tool.move.siblingHintA': 'click container ⇒ drag child',
    'tool.move.siblingHintB': '◀ ▶',
    'tool.move.outOf': 'Move up a level',
    'tool.move.intoChild': 'Move into next sibling',

    'tool.hueshift.label': 'Hue',
    'tool.hueshift.desc': 'Adjust hue, saturation, lightness',
    'tool.hueshift.sat': 'Saturation',
    'tool.hueshift.lum': 'Lightness',
    'tool.hueshift.hue': 'Hue',
    'tool.hueshift.alpha': 'Opacity',

    'tool.rotate.label': 'Rotate',
    'tool.rotate.desc': 'Rotate an element',
    'tool.rotate.one': 'Rotate 1°',
    'tool.rotate.fifteen': 'Rotate 15°',
    'tool.sizing.label': 'Size',
    'tool.sizing.desc': 'Resize a block and change how images are cropped',
    'tool.sizing.width': 'Width ±5%',
    'tool.sizing.widthFine': 'Width ±1%',
    'tool.sizing.fit': 'Image fit',

    'tool.boxshadow.label': 'Shadow',
    'tool.boxshadow.desc': 'Adjust box shadow',
    'tool.boxshadow.offset': 'X/Y offset',
    'tool.boxshadow.blur': 'Blur',
    'tool.boxshadow.spread': 'Spread',
    'tool.boxshadow.alpha': 'Opacity',

    'tool.font.label': 'Font',
    'tool.font.desc': 'Adjust text styles',
    'tool.font.size': 'Size',
    'tool.font.align': 'Align',
    'tool.font.lineHeight': 'Line height',
    'tool.font.letterSpacing': 'Letter spacing',
    'tool.font.weight': 'Weight',

    'tool.text.label': 'Edit text',
    'tool.text.desc': 'Click or double-click text to edit; press <b>Esc</b> to finish',

    'tool.export.label': 'Export',
    'tool.export.desc': 'Export changes or copy an AI-ready prompt',
    'tool.export.openExport': 'Open export',
    'tool.export.openHint': 'click or press O',
    'tool.export.formats': 'Formats',
    'tool.export.formatsHint': 'AI Prompt / CSS / JSON / MD',
    'tool.export.undo': 'Undo last change',

    'tool.search.label': 'Search',
    'tool.search.desc': 'Search elements by CSS selector, or use built-in commands',

    'tool.language.label': 'Language',
    'tool.language.desc': 'Click to switch UI language (繁中／English)',
    'tool.language.current': 'Current language',
    'tool.language.zhTW': '繁體中文',
    'tool.language.en': 'English',
    'tool.language.applyHint': 'Click the 🌐 button to toggle the language',
    'tool.language.switched': 'Language switched to: English',
    'preview.iframeHint': 'Focus is inside an embedded frame; click the page background to restore shortcuts',

    'export.title': 'Export changes',
    'export.subtitle': 'Export ShowToAI edits as CSS, JSON or Markdown',
    'export.cta.css': 'Export CSS',
    'export.cta.json': 'Export JSON',
    'export.cta.markdown': 'Export Markdown',
    'export.cta.copyCss': 'Copy CSS',
    'export.cta.close': 'Close',
    'export.empty.title': 'No changes recorded yet',
    'export.empty.subtitle': 'Edit the page with ShowToAI; changes will show up here automatically',
    'export.summary.elements': 'element(s)',
    'export.summary.changes': 'change(s)',
    'export.copied': 'CSS copied to clipboard',

    'hotkeymap.add': 'Add',
    'hotkeymap.subtract': 'Subtract',
    'hotkeymap.to': 'to',
    'hotkeymap.from': 'from',
    'hotkeymap.top': 'the top side',
    'hotkeymap.bottom': 'the bottom side',
    'hotkeymap.left': 'the left side',
    'hotkeymap.right': 'the right side',
    'hotkeymap.allSides': 'all sides',
    'hotkeymap.arrowKey': '[arrow key]',
    'hotkeymap.by': 'by',
    'hotkeymap.tool': 'Tool',
    'hotkeymap.shortcutHint': 'Tool Shortcut Hotkey',

    'metatip.localMods': 'Local Modifications / Inline Styles',
    'move.dragBounds': 'Drag Bounds',
    'search.placeholder': 'ex: images, .btn, button, text, ...',

    'export.cta.copyAi': 'Copy AI Prompt',
    'export.aiPrompt.intro': 'Below are the visual edits I just made on a webpage using ShowToAI. Please convert them into maintainable code (CSS / Tailwind / inline style / React — whichever fits best) and call out anything I could improve.',
    'export.aiPrompt.summary': 'Summary',
    'export.aiPrompt.source': 'Source',
    'export.aiPrompt.detailedChanges': 'Detailed changes',
    'export.aiPrompt.before': 'Before',
    'export.aiPrompt.after': 'After',
    'export.aiPrompt.diffs': 'Diffs',
    'export.aiPrompt.task': 'What I want you to do',
    'export.aiPrompt.taskBody': '1. The corresponding CSS / Tailwind / React snippet\n2. Suggestions on naming and reusability\n3. Considerations (accessibility / responsive design / hover state)',
    'export.aiPrompt.copied': 'AI Prompt copied to clipboard',
    'export.aiPrompt.elementSummary': 'element(s),',
    'export.aiPrompt.changeSummary': 'change(s)',
  },
}

const detectInitialLocale = () => {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored && SUPPORTED_LOCALES.includes(stored)) return stored
    }
  } catch (_) {}

  if (typeof navigator !== 'undefined' && navigator.language) {
    const lang = navigator.language
    if (lang === 'zh-TW' || lang.startsWith('zh')) return 'zh-TW'
    if (lang.startsWith('en')) return 'en'
  }

  return 'en'
}

let currentLocale = detectInitialLocale()
const listeners = new Set()

export const getLocale = () => currentLocale
export const getSupportedLocales = () => SUPPORTED_LOCALES.slice()

export const setLocale = next => {
  if (!SUPPORTED_LOCALES.includes(next) || next === currentLocale) return

  currentLocale = next
  try {
    if (typeof localStorage !== 'undefined')
      localStorage.setItem(STORAGE_KEY, next)
  } catch (_) {}

  try {
    if (
      typeof chrome !== 'undefined'
      && chrome.storage
      && chrome.storage.local
      && chrome.storage.local.set
    ) chrome.storage.local.set({ [STORAGE_KEY]: next })
  } catch (_) {}

  listeners.forEach(fn => {
    try { fn(next) } catch (_) {}
  })
}

export const onLocaleChange = listener => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const t = key => {
  const dict = messages[currentLocale] || messages[DEFAULT_LOCALE]
  if (key in dict) return dict[key]

  const fallback = messages[DEFAULT_LOCALE]
  if (key in fallback) return fallback[key]

  return key
}

export const i18nMessages = messages
