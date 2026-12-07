import { getCssSelector } from 'css-selector-generator'
import hotkeys from 'hotkeys-js'
import { t, getLocale, onLocaleChange } from '../utilities/i18n'

const selector_options = {
  selectors: ['id', 'class', 'tag', 'nthchild'],
  blacklist: [
    'vis-bug',
    'hotkey-map',
    'visbug-*',
    '[data-selected]',
    '[data-label-id]',
    '[data-pseudo-select]',
    '[data-measuring]',
    '[data-outward]',
    '[data-selected-hide]',
    '[draggable]',
    '[style]',
  ],
  includeTag: true,
  combineWithinSelector: true,
  combineBetweenSelectors: true,
  ignoreGeneratedClassNames: true,
  maxCombinations: 64,
  maxCandidates: 64,
}

const state = {
  changeId: 0,
  changes: [],
  undoStack: [],
  dialog: null,
  summary: null,
  shadowRoot: null,
  visbug: null,
  selectionSnapshots: new WeakMap(),
  textSnapshots: new WeakMap(),
  originalBaselines: new Map(),
  deletedEntries: [],
  duplicatedClones: new Set(),
  startedAt: null,
  undoInProgress: false,
}

const isElement = node =>
  node && node.nodeType === 1

const escapeHtml = value =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const unstableSelectorPattern = /\[(style|data-selected|data-label-id|data-pseudo-select|data-measuring|data-outward|data-selected-hide|draggable)(?:=[^\]]+)?\]/

const TRANSIENT_PROPERTIES = new Set([
  'cursor',
  'transition',
  'transition-property',
  'transition-duration',
  'transition-timing-function',
  'transition-delay',
  'transition-behavior',
  'will-change',
])

const isIgnoredNode = node =>
     !isElement(node)
  || node.nodeName === 'VIS-BUG'
  || node.nodeName === 'HOTKEY-MAP'
  || node.nodeName === 'SCRIPT'
  || node.nodeName === 'STYLE'
  || node.nodeName === 'LINK'
  || node.nodeName === 'META'
  || node.nodeName === 'NOSCRIPT'
  || node.hasAttribute('data-showtoai-script')
  || node.nodeName.startsWith('VISBUG-')
  || node.closest('vis-bug')
  || node.closest('hotkey-map')

const STRIP_ATTRS = [
  'data-selected',
  'data-label-id',
  'data-pseudo-select',
  'data-measuring',
  'data-outward',
  'data-selected-hide',
  'data-showtoai-editing',
  'contenteditable',
  'spellcheck',
  'draggable',
]

const getCleanOuterHTML = el => {
  if (!isElement(el)) return ''
  try {
    const clone = el.cloneNode(true)
    STRIP_ATTRS.forEach(a => clone.removeAttribute(a))
    clone.querySelectorAll && clone.querySelectorAll('[data-selected],[data-label-id],[data-showtoai-editing]').forEach(n => {
      STRIP_ATTRS.forEach(a => n.removeAttribute(a))
    })
    return clone.outerHTML
  } catch (_) {
    return el.outerHTML || ''
  }
}

const captureInlineStyles = el =>
  Array.from(el.style).reduce((styles, prop) => {
    if (!TRANSIENT_PROPERTIES.has(prop))
      styles[prop] = el.style.getPropertyValue(prop)
    return styles
  }, {})

const captureComputedFallback = (el, props) => {
  const out = {}
  try {
    const cs = window.getComputedStyle(el)
    props.forEach(prop => {
      const val = cs.getPropertyValue(prop)
      if (val) out[prop] = val.trim()
    })
  } catch (_) {}
  return out
}

const captureSelectionSnapshot = el => ({
  styles: captureInlineStyles(el),
  computed: captureComputedFallback(el, [
    'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align',
    'color', 'background-color', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'width', 'max-width', 'height', 'transform', 'box-shadow', 'border-color', 'opacity',
    'position', 'top', 'left', 'right', 'bottom', 'display', 'flex-direction', 'justify-content', 'align-items',
  ]),
  styleText: el.getAttribute('style') || '',
  outerHTML: getCleanOuterHTML(el),
  textContent: el.textContent || '',
  innerHTML: el.innerHTML,
  childCount: el.childElementCount,
  imageSrc: el.nodeName === 'IMG' ? el.currentSrc || el.src : null,
  imageSrcset: el.nodeName === 'IMG' ? el.srcset : null,
})

const diffInlineStyles = (before = {}, after = {}, computedBefore = null) =>
  Array.from(new Set([
    ...Object.keys(before),
    ...Object.keys(after),
  ]))
  .filter(property => !TRANSIENT_PROPERTIES.has(property))
  .sort()
  .reduce((diffs, property) => {
    const beforeValue = before[property] || null
    const afterValue = after[property] || null

    if (beforeValue !== afterValue)
      diffs.push({
        property,
        before: beforeValue !== null ? beforeValue : (computedBefore && computedBefore[property] ? computedBefore[property] : null),
        after: afterValue,
      })

    return diffs
  }, [])

const buildNodeLabel = node => {
  if (!isElement(node))
    return null

  const tag = node.nodeName.toLowerCase()
  const id = node.id ? `#${node.id}` : ''
  const classes = Array.from(node.classList || [])
    .slice(0, 2)
    .map(name => `.${name}`)
    .join('')

  return `${tag}${id}${classes}`
}

const buildDomPath = el => {
  if (!isElement(el))
    return null

  const path = []
  let node = el

  while (isElement(node) && node !== document.body) {
    path.unshift(buildNodeLabel(node))
    node = node.parentElement
  }

  return `body > ${path.join(' > ')}`
}

const buildSegmentSelector = node => {
  const tag = node.nodeName.toLowerCase()

  if (node.id)
    return `${tag}#${CSS.escape(node.id)}`

  const classes = Array.from(node.classList || [])
    .filter(Boolean)
    .slice(0, 2)

  if (classes.length) {
    const classSelector = `${tag}${classes.map(name =>
      `.${CSS.escape(name)}`).join('')}`

    if (
         node.parentElement
      && node.parentElement.querySelectorAll(`:scope > ${classSelector}`).length === 1
    ) return classSelector
  }

  if (!node.parentElement)
    return tag

  const index = Array.from(node.parentElement.children).indexOf(node) + 1
  return `${tag}:nth-child(${index})`
}

const buildStructuralSelector = el => {
  const segments = []
  let node = el

  while (isElement(node) && node !== document.body) {
    segments.unshift(buildSegmentSelector(node))
    const candidate = `body > ${segments.join(' > ')}`

    if (document.querySelector(candidate) === el)
      return candidate

    node = node.parentElement
  }

  return `body > ${segments.join(' > ')}`
}

const isSelectorUsable = (selector, element) => {
  if (!selector || unstableSelectorPattern.test(selector))
    return false

  try {
    return (
         document.querySelector(selector) === element
      && document.querySelectorAll(selector).length === 1
    )
  } catch (e) {
    return false
  }
}

const buildSelector = el => {
  if (!isElement(el))
    return null

  try {
    const root = el.getRootNode && el.getRootNode()
    const generated = getCssSelector(el, {
      ...selector_options,
      root: root && root.querySelector ? root : document,
    })

    return isSelectorUsable(generated, el)
      ? generated
      : buildStructuralSelector(el)
  } catch (e) {
    return buildStructuralSelector(el)
  }
}

const createNodeLocation = el => ({
  parentSelector: isElement(el && el.parentElement)
    ? buildSelector(el.parentElement)
    : null,
  index: isElement(el && el.parentElement)
    ? Array.from(el.parentElement.children).indexOf(el)
    : -1,
})

const describeNode = el => ({
  selector: buildSelector(el),
  domPath: buildDomPath(el),
  outerHTML: el.outerHTML,
  location: createNodeLocation(el),
})

export const describeExportNode = describeNode

const asNodeDescription = entry =>
  isElement(entry)
    ? describeNode(entry)
    : entry

const getChangedElementCount = (changes = state.changes) =>
  new Set(changes
    .map(change => change.selector || change.domPath)
    .filter(Boolean))
    .size

const pushChange = ({
  type,
  element = null,
  selector = null,
  domPath = null,
  diffs = [],
  before = null,
  after = null,
  ...detail
}) => {
  const targetSelector = selector || buildSelector(element)
  const targetPath = domPath || buildDomPath(element)

  state.changes.push({
    id: `change-${++state.changeId}`,
    timestamp: Date.now(),
    type,
    selector: targetSelector,
    domPath: targetPath,
    diffs,
    before,
    after,
    ...detail,
  })
}

const createPreviewChange = ({
  type,
  element = null,
  selector = null,
  domPath = null,
  diffs = [],
  before = null,
  after = null,
  ...detail
}) => ({
  id: `preview-${type}-${selector || domPath || 'unknown'}`,
  timestamp: Date.now(),
  type,
  selector: selector || buildSelector(element),
  domPath: domPath || buildDomPath(element),
  diffs,
  before,
  after,
  ...detail,
})

const collectPendingStyleChanges = () => {
  if (!state.visbug || !state.visbug.selectorEngine)
    return []

  return state.visbug.selectorEngine.selection().reduce((changes, el) => {
    if (!state.selectionSnapshots.has(el))
      return changes

    const before = state.selectionSnapshots.get(el)
    const after = captureSelectionSnapshot(el)
    const diffs = diffInlineStyles(before.styles, after.styles)

    if (diffs.length)
      changes.push(createPreviewChange({
        type: 'style',
        element: el,
        diffs,
        before: before.styles,
        after: after.styles,
      }))

    return changes
  }, [])
}

const collectPendingTextChanges = () => {
  if (!state.visbug || !state.visbug.selectorEngine)
    return []

  return state.visbug.selectorEngine.selection().reduce((changes, el) => {
    const before = state.textSnapshots.has(el)
      ? state.textSnapshots.get(el)
      : el.__visbugTextBefore

    if (before === undefined)
      return changes

    const after = el.innerHTML

    if (before !== after)
      changes.push(createPreviewChange({
        type: 'text',
        element: el,
        before,
        after,
      }))

    return changes
  }, [])
}

const collectExportChanges = () =>
  [
    ...state.changes,
    ...collectPendingStyleChanges(),
    ...collectPendingTextChanges(),
  ]

const buildFilename = extension => {
  const hostname = (window.location.hostname || 'page')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')

  return `showtoai-export-${hostname || 'page'}-${Date.now()}.${extension}`
}

const aggregateStyleChanges = () =>
  collectExportChanges()
    .filter(change => change.type === 'style' && change.selector && change.diffs.length)
    .reduce((groups, change) => {
      if (!groups.has(change.selector))
        groups.set(change.selector, {
          selector: change.selector,
          domPath: change.domPath,
          diffs: new Map(),
        })

      const entry = groups.get(change.selector)

      change.diffs.forEach(diff => {
        if (entry.diffs.has(diff.property)) {
          const previous = entry.diffs.get(diff.property)
          entry.diffs.set(diff.property, {
            property: diff.property,
            before: previous.before,
            after: diff.after,
          })
        }
        else {
          entry.diffs.set(diff.property, diff)
        }
      })

      return groups
    }, new Map())

const serializeCss = () => {
  const changes = collectExportChanges()
  const grouped = Array.from(aggregateStyleChanges().values())
  const header = [
    `/* ShowToAI Changes — ${window.location.href} — ${new Date().toISOString()} */`,
    `/* ${getChangedElementCount(changes)} elements changed, ${changes.length} total changes */`,
    '',
  ].join('\n')

  if (!grouped.length)
    return `${header}/* No style changes recorded */\n`

  return header + grouped.map(({selector, diffs}) => {
    const lines = Array.from(diffs.values()).map(diff =>
      diff.after === null
        ? `  /* ${diff.property} removed; was: ${diff.before || 'unset'} */`
        : `  ${diff.property}: ${diff.after};${diff.before !== null ? ` /* was: ${diff.before} */` : ''}`
    )

    return `${selector} {\n${lines.join('\n')}\n}`
  }).join('\n\n') + '\n'
}

const serializeJson = () =>
  {
    const changes = collectExportChanges()

    return JSON.stringify({
      metadata: {
        generator: 'ShowToAI 1.0.0',
        url: window.location.href,
        exportedAt: new Date().toISOString(),
        startedAt: state.startedAt,
        elementCount: getChangedElementCount(changes),
        changeCount: changes.length,
      },
      changes,
    }, null, 2)
  }

const describeDiff = diff =>
  diff.after === null
    ? `${diff.property}: removed (was ${diff.before || 'unset'})`
    : `${diff.property}: ${diff.before || 'unset'} → ${diff.after}`

const summarizeChange = change => {
  switch (change.type) {
    case 'style':
      return change.diffs.map(describeDiff).join(', ')
    case 'text':
      return `text updated`
    case 'move':
      return `moved to ${change.after && change.after.parentSelector ? change.after.parentSelector : 'new parent'}`
    case 'image':
    case 'background-image':
      return `image source updated`
    default:
      return change.type
  }
}

const serializeMarkdown = () => {
  const changes = collectExportChanges()
  const lines = [
    '# ShowToAI Export',
    '',
    `- URL: ${window.location.href}`,
    `- Exported At: ${new Date().toISOString()}`,
    `- Elements Changed: ${getChangedElementCount(changes)}`,
    `- Total Changes: ${changes.length}`,
    '',
  ]

  if (!changes.length) {
    lines.push('No changes recorded.')
    return lines.join('\n')
  }

  changes.forEach(change => {
    lines.push(`## ${change.type} — ${change.selector || change.domPath || 'unknown target'}`)
    lines.push(`- Summary: ${summarizeChange(change)}`)

    if (change.before !== null)
      lines.push(`- Before: \`${JSON.stringify(change.before)}\``)

    if (change.after !== null)
      lines.push(`- After: \`${JSON.stringify(change.after)}\``)

    if (change.diffs.length) {
      lines.push('- Diffs:')
      change.diffs.forEach(diff =>
        lines.push(`  - ${describeDiff(diff)}`))
    }

    lines.push('')
  })

  return lines.join('\n')
}

const fenceFor = content => {
  const runs = String(content).match(/`{3,}/g)
  const longest = runs ? Math.max(...runs.map(run => run.length)) : 0
  return '`'.repeat(Math.max(3, longest + 1))
}

const serializeAiPrompt = () => {
  const changes = collectExportChanges()
  const elementCount = getChangedElementCount(changes)
  const lines = [
    t('export.aiPrompt.intro'),
    '',
    `## ${t('export.aiPrompt.summary')}`,
    `- ${elementCount} ${t('export.aiPrompt.elementSummary')} ${changes.length} ${t('export.aiPrompt.changeSummary')}`,
    `- ${t('export.aiPrompt.source')}: ${window.location.href}`,
    '',
  ]

  if (!changes.length) {
    lines.push('（尚無變更 / no changes recorded）')
  } else {
    lines.push(`## ${t('export.aiPrompt.detailedChanges')}`)
    lines.push('')

    changes.forEach((change, i) => {
      lines.push(`### ${i + 1}. ${change.type} — \`${change.selector || change.domPath || 'unknown'}\``)

      if (change.type === 'text') {
        if (typeof change.before === 'string') {
          const fence = fenceFor(change.before)
          lines.push(`- ${t('export.aiPrompt.before')}:`)
          lines.push(`${fence}html`)
          lines.push(change.before)
          lines.push(fence)
        }
        if (typeof change.after === 'string') {
          const fence = fenceFor(change.after)
          lines.push(`- ${t('export.aiPrompt.after')}:`)
          lines.push(`${fence}html`)
          lines.push(change.after)
          lines.push(fence)
        }
      } else {
        const beforeHtml = (change.before && typeof change.before === 'object' && change.before.outerHTML)
          || change.beforeOuterHTML
        const afterHtml = (change.after && typeof change.after === 'object' && change.after.outerHTML)
          || change.afterOuterHTML

        if (beforeHtml) {
          const fence = fenceFor(beforeHtml)
          lines.push(`- ${t('export.aiPrompt.before')} outerHTML:`)
          lines.push(`${fence}html`)
          lines.push(beforeHtml)
          lines.push(fence)
        }

        if (afterHtml) {
          const fence = fenceFor(afterHtml)
          lines.push(`- ${t('export.aiPrompt.after')} outerHTML:`)
          lines.push(`${fence}html`)
          lines.push(afterHtml)
          lines.push(fence)
        }
      }

      if (change.diffs && change.diffs.length) {
        lines.push(`- ${t('export.aiPrompt.diffs')}:`)
        change.diffs.forEach(diff =>
          lines.push(`  - ${describeDiff(diff)}`))
      }

      lines.push('')
    })
  }

  lines.push(`## ${t('export.aiPrompt.task')}`)
  lines.push(t('export.aiPrompt.taskBody'))

  return lines.join('\n')
}

const serializeChanges = (format = 'json') => {
  if (
       document.activeElement
    && document.activeElement.getAttribute
    && document.activeElement.getAttribute('contenteditable') === 'true'
  ) document.activeElement.blur()

  switch (format) {
    case 'css':
      return serializeCss()
    case 'markdown':
    case 'md':
      return serializeMarkdown()
    case 'ai-prompt':
    case 'ai':
      return serializeAiPrompt()
    case 'json':
    default:
      return serializeJson()
  }
}

const downloadExport = format => {
  const extension = format === 'markdown' ? 'md' : format
  const blob = new Blob([serializeChanges(format)], {
    type: format === 'json'
      ? 'application/json'
      : 'text/plain;charset=utf-8',
  })

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = buildFilename(extension)
  anchor.click()
  URL.revokeObjectURL(url)
}

const writeToClipboardWithFallback = async text => {
  try {
    if (window.isSecureContext && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      return
    }
  } catch (_) {}

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.cssText = 'position:absolute;left:-9999px;top:-9999px;opacity:0;'
  state.dialog.appendChild(textarea)
  textarea.focus()
  textarea.select()
  textarea.setSelectionRange(0, text.length)
  document.execCommand('copy')
  textarea.remove()
}

const copyCssToClipboard = () =>
  writeToClipboardWithFallback(serializeChanges('css'))

const copyAiPromptToClipboard = () =>
  writeToClipboardWithFallback(serializeAiPrompt())

const EMPTY_STATE_SVG = `
  <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="visbug-empty-grad" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#3b82f6"/>
        <stop offset="1" stop-color="#22d3ee"/>
      </linearGradient>
    </defs>
    <rect x="8" y="14" width="48" height="36" rx="8" fill="url(#visbug-empty-grad)" opacity="0.15"/>
    <rect x="8" y="14" width="48" height="36" rx="8" stroke="url(#visbug-empty-grad)" stroke-width="1.5" fill="none" stroke-dasharray="4 3"/>
    <path d="M22 32 L30 40 L44 24" stroke="url(#visbug-empty-grad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </svg>
`

const renderSummary = () => {
  if (!state.summary)
    return

  const changes = collectExportChanges()
  const recent = changes.slice(-6).reverse()

  const sep = getLocale() === 'zh-TW' ? '，' : ', '

  state.summary.innerHTML = recent.length
    ? `<div style="background:#1f2937;border-radius:8px;padding:10px 12px;">
        <p style="margin:0 0 8px;font:13px/1.4 system-ui;color:#e5e7eb;">
          <b>${getChangedElementCount(changes)}</b> ${t('export.summary.elements')}${sep}<b>${changes.length}</b> ${t('export.summary.changes')}
        </p>
        <div style="max-height:200px;overflow:auto;">
          ${recent.map(change =>
            `<div style="padding:4px 0;font:12px/1.6 system-ui;color:#d1d5db;border-bottom:1px solid #374151;">
              <code style="background:#374151;padding:1px 5px;border-radius:3px;font-size:11px;color:#fbbf24;">${escapeHtml(change.type)}</code>
              <span style="color:#93c5fd;margin-left:6px;">${escapeHtml(change.selector || change.domPath || 'unknown')}</span>
            </div>`
          ).join('')}
        </div>
      </div>`
    : `<div style="background:#1f2937;border-radius:8px;padding:24px 12px;text-align:center;display:grid;gap:10px;justify-items:center;">
        ${EMPTY_STATE_SVG}
        <p style="margin:0;font:600 13px/1.4 system-ui;color:#e5e7eb;">${t('export.empty.title')}</p>
        <p style="margin:0;font:12px/1.5 system-ui;color:#cbd5e1;max-width:34ch;">${t('export.empty.subtitle')}</p>
      </div>`
}

const DIALOG_HEADER_ICON = `
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5 20h14v-2H5v2zm7-18l-5.5 5.5h3.5V16h4V7.5H17.5L12 2z" fill="currentColor"/>
  </svg>
`

const renderDialogShell = () => {
  const btnStyle = 'padding:9px 14px;border:none;border-radius:8px;font:600 13px/1.3 system-ui;cursor:pointer;color:#ffffff;background:linear-gradient(135deg,#2563eb,#4f46e5);box-shadow:0 4px 12px rgba(79,70,229,.35);transition:transform .12s ease, box-shadow .12s ease;'
  const btnCopy   = 'padding:9px 14px;border:none;border-radius:8px;font:600 13px/1.3 system-ui;cursor:pointer;color:#052e16;background:linear-gradient(135deg,#34d399,#10b981);box-shadow:0 4px 12px rgba(16,185,129,.3);transition:transform .12s ease, box-shadow .12s ease;'
  const btnAi    = 'padding:9px 14px;border:none;border-radius:8px;font:600 13px/1.3 system-ui;cursor:pointer;color:#ffffff;background:linear-gradient(135deg,#7c3aed,#6d28d9);box-shadow:0 4px 12px rgba(124,58,237,.4);transition:transform .12s ease, box-shadow .12s ease;'
  const btnSecondary = 'padding:9px 14px;border:1px solid #4b5563;border-radius:8px;font:600 13px/1.3 system-ui;cursor:pointer;color:#e5e7eb;background:transparent;'

  return `
    <form method="dialog" style="padding:22px 22px 20px;display:grid;gap:14px;background:#111827;color:#f9fafb;">
      <div style="display:flex;gap:10px;align-items:flex-start;">
        <span style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;background:rgba(59,130,246,.15);color:#60a5fa;">${DIALOG_HEADER_ICON}</span>
        <div style="flex:1;">
          <h3 style="margin:0 0 4px;font:700 17px/1.2 system-ui;">${t('export.title')}</h3>
          <p style="margin:0;font:12px/1.45 system-ui;color:#9ca3af;">${t('export.subtitle')}</p>
        </div>
      </div>
      <div data-export-summary></div>
      <div data-export-toast aria-live="polite" style="display:none;padding:8px 12px;border-radius:8px;background:rgba(16,185,129,.15);color:#34d399;font:600 12px/1.3 system-ui;text-align:center;"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
        <button type="button" data-export-format="css" style="${btnStyle}">${t('export.cta.css')}</button>
        <button type="button" data-export-format="json" style="${btnStyle}">${t('export.cta.json')}</button>
        <button type="button" data-export-format="markdown" style="${btnStyle}">${t('export.cta.markdown')}</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" data-export-copy="css" style="${btnCopy}">${t('export.cta.copyCss')}</button>
        <button type="button" data-export-copy="ai" style="${btnAi}">${t('export.cta.copyAi')}</button>
      </div>
      <button type="submit" style="${btnSecondary}width:100%;">${t('export.cta.close')}</button>
    </form>
  `
}

const ensureDialog = () => {
  if (state.dialog || !state.shadowRoot)
    return

  state.dialog = document.createElement('dialog')
  state.dialog.style.cssText = `
    border:none;
    border-radius:16px;
    padding:0;
    max-width:540px;
    width:min(540px, calc(100vw - 32px));
    box-shadow:0 24px 64px rgba(0,0,0,.45);
  `

  state.dialog.innerHTML = renderDialogShell()
  state.summary = state.dialog.querySelector('[data-export-summary]')
  state.toast = state.dialog.querySelector('[data-export-toast]')

  state.dialog.addEventListener('click', async e => {
    const exportButton = e.target.closest('[data-export-format]')
    const copyButton = e.target.closest('[data-export-copy]')

    if (exportButton)
      downloadExport(exportButton.getAttribute('data-export-format'))

    if (copyButton) {
      const kind = copyButton.getAttribute('data-export-copy')
      if (kind === 'ai') {
        await copyAiPromptToClipboard()
        showToast(t('export.aiPrompt.copied'))
      }
      else {
        await copyCssToClipboard()
        showToast(t('export.copied'))
      }
    }
  })

  state.shadowRoot.appendChild(state.dialog)

  state.unsubscribeLocale = onLocaleChange(() => rebuildDialog())
}

const rebuildDialog = () => {
  if (!state.dialog) return
  const wasOpen = state.dialog.open || state.dialog.hasAttribute('open')
  state.dialog.innerHTML = renderDialogShell()
  state.summary = state.dialog.querySelector('[data-export-summary]')
  state.toast = state.dialog.querySelector('[data-export-toast]')
  if (wasOpen) renderSummary()
}

const showToast = (message, ms = 1800) => {
  if (!state.toast) return
  state.toast.textContent = message
  state.toast.style.display = 'block'
  clearTimeout(state.toastTimer)
  state.toastTimer = setTimeout(() => {
    if (state.toast) state.toast.style.display = 'none'
  }, ms)
}

const closeDialog = () => {
  if (!state.dialog)
    return

  if (state.dialog.close)
    state.dialog.close()
  else
    state.dialog.removeAttribute('open')
}

const pushUndo = fn =>
  state.undoStack.push(fn)

const performUndo = () => {
  if (!state.undoStack.length) return

  state.undoInProgress = true
  const undo = state.undoStack.pop()
  state.changes.pop()

  try { undo() } catch (_) {}

  if (state.visbug && state.visbug.selectorEngine) {
    state.visbug.selectorEngine.selection().forEach(el => {
      state.selectionSnapshots.set(el, captureSelectionSnapshot(el))
    })
  }

  state.undoInProgress = false
}

const previewState = {
  active: false,
  snapshots: new Map(),
  restoredDeleted: [],
  hiddenClones: [],
  hiddenOverlays: [],
}

const captureLiveSnapshot = el => ({
  styleText: el.getAttribute('style') || '',
  innerHTML: el.innerHTML,
  src: el.nodeName === 'IMG' ? el.src : null,
  srcset: el.nodeName === 'IMG' ? el.srcset : null,
})

const ensureOriginalBaseline = (el, { trackStyle = false, trackText = false, trackImage = false, override = null } = {}) => {
  if (isIgnoredNode(el)) return
  let entry = state.originalBaselines.get(el)
  if (!entry) {
    entry = {
      ...captureLiveSnapshot(el),
      trackStyle: false,
      trackText: false,
      trackImage: false,
    }
    state.originalBaselines.set(el, entry)
  }
  if (trackStyle && !entry.trackStyle) {
    entry.styleText = override && override.styleText !== undefined
      ? override.styleText
      : (el.getAttribute('style') || '')
    entry.trackStyle = true
  }
  if (trackText && !entry.trackText) {
    entry.innerHTML = override && override.innerHTML !== undefined
      ? override.innerHTML
      : el.innerHTML
    entry.trackText = true
  }
  if (trackImage && !entry.trackImage) {
    entry.src = override && override.src !== undefined
      ? override.src
      : (el.nodeName === 'IMG' ? el.src : null)
    entry.srcset = override && override.srcset !== undefined
      ? override.srcset
      : (el.nodeName === 'IMG' ? el.srcset : null)
    entry.trackImage = true
  }
}

const applySnapshotToElement = (el, snap, mask = snap) => {
  if (mask.trackStyle) {
    if (snap.styleText)
      el.setAttribute('style', snap.styleText)
    else
      el.removeAttribute('style')
  }

  if (mask.trackText && el.innerHTML !== snap.innerHTML)
    el.innerHTML = snap.innerHTML

  if (mask.trackImage && el.nodeName === 'IMG') {
    if (snap.src !== null && el.src !== snap.src) el.src = snap.src
    if (snap.srcset !== null && el.srcset !== snap.srcset) el.srcset = snap.srcset
  }
}

const enterPreviewOriginal = () => {
  if (previewState.active) return
  previewState.active = true

  // 0. 暫時隱藏 ShowToAI 選取框、檢視卡與輔助線，避免殘留框線干擾原版對比
  previewState.hiddenOverlays = []
  document.querySelectorAll(
    'visbug-handles, visbug-label, visbug-hover, visbug-distance, visbug-boxmodel, visbug-overlay, visbug-metatip, visbug-ally, visbug-gridlines'
  ).forEach(node => {
    previewState.hiddenOverlays.push({ node, visibility: node.style.visibility })
    node.style.visibility = 'hidden'
  })

  // 1. 暫時把被刪除的元素依反序插回原位
  previewState.restoredDeleted = []
  for (let i = state.deletedEntries.length - 1; i >= 0; i--) {
    const entry = state.deletedEntries[i]
    if (!entry.el.isConnected && entry.parent && entry.parent.isConnected) {
      const ref = entry.next && entry.next.parentNode === entry.parent ? entry.next : null
      entry.parent.insertBefore(entry.el, ref)
      previewState.restoredDeleted.push(entry.el)
    }
  }

  // 2. 暫時隱藏複製出來的元素
  previewState.hiddenClones = []
  state.duplicatedClones.forEach(clone => {
    if (!clone.isConnected) return
    previewState.hiddenClones.push({
      clone,
      display: clone.style.getPropertyValue('display'),
      priority: clone.style.getPropertyPriority('display'),
    })
    clone.style.setProperty('display', 'none', 'important')
  })

  // 3. 直接以真實 DOM 參照套回「第一次修改前的最初原樣」，並只還原該元素實際被改過的維度（絕不因改樣式而重建父層 innerHTML）
  state.originalBaselines.forEach((origSnap, el) => {
    if (!el || !el.isConnected || isIgnoredNode(el)) return
    if (!previewState.snapshots.has(el)) {
      previewState.snapshots.set(el, {
        ...captureLiveSnapshot(el),
        trackStyle: origSnap.trackStyle,
        trackText: origSnap.trackText,
        trackImage: origSnap.trackImage,
      })
    }
    applySnapshotToElement(el, origSnap, origSnap)
  })
}

const exitPreviewOriginal = () => {
  if (!previewState.active) return
  previewState.active = false

  previewState.snapshots.forEach((snap, el) => {
    if (!el || !el.isConnected) return
    applySnapshotToElement(el, snap, snap)
  })
  previewState.snapshots.clear()

  previewState.hiddenClones.forEach(({ clone, display, priority }) => {
    if (!clone.isConnected) return
    if (display)
      clone.style.setProperty('display', display, priority)
    else
      clone.style.removeProperty('display')
  })
  previewState.hiddenClones = []

  previewState.restoredDeleted.forEach(el => {
    if (el.isConnected) el.remove()
  })
  previewState.restoredDeleted = []

  previewState.hiddenOverlays.forEach(({ node, visibility }) => {
    if (node.isConnected) node.style.visibility = visibility
  })
  previewState.hiddenOverlays = []
}

const isPreviewKeyEvent = e =>
  e.code === 'Backquote' || e.key === '`' || e.key === '~'

const handlePreviewKeyDown = e => {
  if (!isPreviewKeyEvent(e) || e.repeat) return
  if (e.metaKey || e.ctrlKey || e.altKey) return

  const target = e.target
  if (target && target.hasAttribute && target.hasAttribute('data-showtoai-editing')) {
    if (typeof target.blur === 'function') target.blur()
  } else if (target && (
        target.tagName === 'INPUT'
     || target.tagName === 'TEXTAREA'
     || target.isContentEditable
  )) return

  e.preventDefault()
  e.stopImmediatePropagation()
  enterPreviewOriginal()
}

const handlePreviewKeyUp = e => {
  if (!isPreviewKeyEvent(e)) return
  if (previewState.active) {
    e.preventDefault()
    e.stopImmediatePropagation()
    exitPreviewOriginal()
  }
}

const handlePreviewBlur = () => {
  if (previewState.active) exitPreviewOriginal()
  setTimeout(() => {
    try {
      if (
        document.activeElement
        && document.activeElement.tagName === 'IFRAME'
        && state.visbug
        && typeof state.visbug.showToast === 'function'
        && (state.changes.length > 0 || state.originalBaselines.size > 0)
      ) {
        state.visbug.showToast(t('preview.iframeHint'))
      }
    } catch (_) {}
  }, 50)
}

const handleVisibilityChange = () => {
  if (document.hidden && previewState.active) exitPreviewOriginal()
}

export const isPreviewingOriginal = () => previewState.active

const getPageSession = () => {
  if (typeof window === 'undefined') return null
  if (!window.__showtoaiSession) {
    window.__showtoaiSession = {
      changeId: 0,
      changes: [],
      undoStack: [],
      originalBaselines: new Map(),
      deletedEntries: [],
      duplicatedClones: new Set(),
      startedAt: Date.now(),
    }
  }
  return window.__showtoaiSession
}

export const initExportFeature = ({ visbug, shadowRoot }) => {
  const session = getPageSession()
  if (session) {
    state.changeId = session.changeId
    state.changes = session.changes
    state.undoStack = session.undoStack
    state.originalBaselines = session.originalBaselines
    state.deletedEntries = session.deletedEntries
    state.duplicatedClones = session.duplicatedClones
    state.startedAt = session.startedAt
  } else {
    state.changeId = 0
    state.changes = []
    state.undoStack = []
    state.originalBaselines = new Map()
    state.deletedEntries = []
    state.duplicatedClones = new Set()
    state.startedAt = Date.now()
  }
  state.selectionSnapshots = new WeakMap()
  state.textSnapshots = new WeakMap()
  state.shadowRoot = shadowRoot
  state.visbug = visbug
  state.undoInProgress = false

  hotkeys('ctrl+z,meta+z', e => {
    e.preventDefault()
    e.stopPropagation()
    performUndo()
  })

  window.addEventListener('keydown', handlePreviewKeyDown, true)
  window.addEventListener('keyup', handlePreviewKeyUp, true)
  window.addEventListener('blur', handlePreviewBlur)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  ensureDialog()

  return {
    showModal() {
      renderSummary()
      if (!state.dialog)
        return

      if (state.dialog.open)
        return

      if (state.dialog.showModal)
        state.dialog.showModal()
      else
        state.dialog.setAttribute('open', true)
    },
    hideModal() {
      closeDialog()
    },
    serialize(format) {
      return serializeChanges(format)
    },
    summary() {
      const changes = collectExportChanges()
      return {
        elementCount: getChangedElementCount(changes),
        changeCount: changes.length,
      }
    },
  }
}

export const teardownExportFeature = () => {
  closeDialog()
  hotkeys.unbind('ctrl+z,meta+z')

  window.removeEventListener('keydown', handlePreviewKeyDown, true)
  window.removeEventListener('keyup', handlePreviewKeyUp, true)
  window.removeEventListener('blur', handlePreviewBlur)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  exitPreviewOriginal()

  if (state.unsubscribeLocale) {
    state.unsubscribeLocale()
    state.unsubscribeLocale = null
  }

  if (state.toastTimer) {
    clearTimeout(state.toastTimer)
    state.toastTimer = null
  }

  if (state.dialog) {
    state.dialog.remove()
    state.dialog = null
    state.summary = null
    state.toast = null
  }

  const session = getPageSession()
  if (session) session.changeId = state.changeId

  state.shadowRoot = null
  state.visbug = null
  state.undoInProgress = false
  state.selectionSnapshots = new WeakMap()
  state.textSnapshots = new WeakMap()
}

export const beginStyleCapture = el => {
  if (isIgnoredNode(el))
    return

  ensureOriginalBaseline(el, { trackStyle: true })
  state.selectionSnapshots.set(el, captureSelectionSnapshot(el))
}

const isToolSetupArtifact = diffs => {
  const hasPositionOnly = diffs.every(d => d.property === 'position')
  const setsRelative = diffs.some(d => d.property === 'position' && d.after === 'relative')
  return hasPositionOnly && setsRelative
}

export const endStyleCapture = el => {
  if (state.undoInProgress) return
  if (isIgnoredNode(el) || !state.selectionSnapshots.has(el))
    return

  const before = state.selectionSnapshots.get(el)
  const after = captureSelectionSnapshot(el)
  let diffs = diffInlineStyles(before.styles, after.styles, before.computed)

  if (isToolSetupArtifact(diffs))
    diffs = diffs.filter(d => d.property !== 'position')

  if (diffs.length) {
    const savedStyleText = before.styleText

    pushChange({
      type: 'style',
      element: el,
      diffs,
      before: before.styles,
      after: after.styles,
      beforeOuterHTML: before.outerHTML,
      afterOuterHTML: after.outerHTML,
    })

    pushUndo(() => {
      if (savedStyleText)
        el.setAttribute('style', savedStyleText)
      else
        el.removeAttribute('style')
    })
  }

  state.selectionSnapshots.delete(el)
}

export const rememberTextBaseline = el => {
  if (isIgnoredNode(el))
    return

  ensureOriginalBaseline(el, { trackText: true })
  state.textSnapshots.set(el, el.innerHTML)
  el.__visbugTextBefore = el.innerHTML
}

export const recordTextChange = el => {
  if (state.undoInProgress) return
  if (isIgnoredNode(el) || (!state.textSnapshots.has(el) && el.__visbugTextBefore === undefined))
    return

  const before = state.textSnapshots.has(el)
    ? state.textSnapshots.get(el)
    : el.__visbugTextBefore
  const after = el.innerHTML

  if (before !== after) {
    pushChange({
      type: 'text',
      element: el,
      before,
      after,
    })

    pushUndo(() => { el.innerHTML = before })
  }

  state.textSnapshots.delete(el)
  delete el.__visbugTextBefore
}

export const recordDuplicate = (source, clone) => {
  if (state.undoInProgress) return
  if (isIgnoredNode(source) || isIgnoredNode(clone))
    return

  pushChange({
    type: 'duplicate',
    element: clone,
    before: null,
    after: {
      outerHTML: getCleanOuterHTML(clone),
    },
    sourceSelector: buildSelector(source),
  })

  state.duplicatedClones.add(clone)

  pushUndo(() => {
    state.duplicatedClones.delete(clone)
    clone.remove()
  })
}

export const recordDelete = el => {
  if (state.undoInProgress) return
  if (isIgnoredNode(el))
    return

  const parent = el.parentNode
  const next = el.nextSibling
  const deleteEntry = { el, parent, next }
  state.deletedEntries.push(deleteEntry)

  pushChange({
    type: 'delete',
    selector: buildSelector(el),
    domPath: buildDomPath(el),
    before: {
      outerHTML: getCleanOuterHTML(el),
    },
    after: null,
  })

  pushUndo(() => {
    const idx = state.deletedEntries.indexOf(deleteEntry)
    if (idx !== -1) state.deletedEntries.splice(idx, 1)
    parent && parent.insertBefore(el, next)
  })
}

export const recordCut = el => {
  if (state.undoInProgress) return
  if (isIgnoredNode(el))
    return

  const parent = el.parentNode
  const next = el.nextSibling

  pushChange({
    type: 'cut',
    selector: buildSelector(el),
    domPath: buildDomPath(el),
    before: {
      outerHTML: getCleanOuterHTML(el),
    },
    after: null,
  })

  pushUndo(() => { parent && parent.insertBefore(el, next) })
}

export const recordPaste = (target, pastedNode) => {
  if (state.undoInProgress) return
  if (isIgnoredNode(target) || isIgnoredNode(pastedNode))
    return

  pushChange({
    type: 'paste',
    element: pastedNode,
    before: null,
    after: {
      outerHTML: pastedNode.outerHTML,
      targetSelector: buildSelector(target),
    },
  })

  pushUndo(() => { pastedNode.remove() })
}

export const recordGroup = ({ elements, wrapper }) => {
  if (state.undoInProgress) return
  if (isIgnoredNode(wrapper))
    return

  const parent = wrapper.parentNode
  const savedPositions = elements.map(el => ({
    el,
    parent: parent,
    next: wrapper,
  }))

  pushChange({
    type: 'group',
    element: wrapper,
    before: elements.map(asNodeDescription),
    after: {
      wrapper: describeNode(wrapper),
    },
    affectedSelectors: elements.map(entry =>
      isElement(entry) ? buildSelector(entry) : entry.selector),
  })

  pushUndo(() => {
    savedPositions.forEach(({ el }) =>
      parent.insertBefore(el, wrapper))
    wrapper.remove()
  })
}

export const recordUngroup = ({ wrappers, children }) => {
  if (state.undoInProgress) return

  const savedWrappers = wrappers.map(w => ({
    wrapper: w,
    parent: w.parentNode || document.body,
    next: w.nextSibling,
    kids: [...w.children],
  }))

  pushChange({
    type: 'ungroup',
    element: children[0] || wrappers[0] || null,
    before: wrappers.map(asNodeDescription),
    after: children.map(asNodeDescription),
    affectedSelectors: wrappers.map(entry =>
      isElement(entry) ? buildSelector(entry) : entry.selector),
  })

  pushUndo(() => {
    savedWrappers.forEach(({ wrapper, parent, next, kids }) => {
      parent.insertBefore(wrapper, next)
      kids.forEach(kid => wrapper.appendChild(kid))
    })
  })
}

export const captureNodeLocation = createNodeLocation

export const recordMove = ({ element, before, after }) => {
  if (state.undoInProgress) return
  if (isIgnoredNode(element))
    return

  if (
       before.parentSelector === after.parentSelector
    && before.index === after.index
  ) return

  const savedParent = element.parentNode
  const savedNext = element.nextSibling

  pushChange({
    type: 'move',
    element,
    before,
    after,
  })

  pushUndo(() => { savedParent && savedParent.insertBefore(element, savedNext) })
}

export const recordSwap = ({ source, target, beforeSource, beforeTarget }) => {
  if (state.undoInProgress) return
  if (isIgnoredNode(source) || isIgnoredNode(target))
    return

  const sourceNext = source.nextSibling
  const sourceParent = source.parentNode
  const targetNext = target.nextSibling
  const targetParent = target.parentNode

  pushChange({
    type: 'swap',
    element: source,
    before: {
      source: beforeSource,
      target: beforeTarget,
    },
    after: {
      source: createNodeLocation(source),
      target: createNodeLocation(target),
    },
    targetSelector: buildSelector(target),
  })

  pushUndo(() => {
    targetParent && targetParent.insertBefore(source, targetNext)
    sourceParent && sourceParent.insertBefore(target, sourceNext)
  })
}

export const recordImageChange = ({ element, before, after }) => {
  if (state.undoInProgress) return
  if (isIgnoredNode(element))
    return

  ensureOriginalBaseline(element, {
    trackImage: true,
    override: {
      src: before && before.src !== undefined ? before.src : element.src,
      srcset: before && before.srcset !== undefined ? before.srcset : element.srcset,
    },
  })

  pushChange({
    type: 'image',
    element,
    before,
    after,
  })

  pushUndo(() => {
    if (before.src !== undefined) element.src = before.src
    if (before.srcset !== undefined) element.srcset = before.srcset
  })
}

export const recordBackgroundImageChange = ({ element, before, after }) => {
  if (state.undoInProgress) return
  if (isIgnoredNode(element))
    return

  const tmp = document.createElement('div')
  const curStyle = element.getAttribute('style') || ''
  if (curStyle) tmp.setAttribute('style', curStyle)
  tmp.style.backgroundImage = (before && before.backgroundImage) || ''
  ensureOriginalBaseline(element, {
    trackStyle: true,
    override: { styleText: tmp.getAttribute('style') || '' },
  })

  pushChange({
    type: 'background-image',
    element,
    before,
    after,
  })

  pushUndo(() => {
    element.style.backgroundImage = before.backgroundImage || null
  })
}
