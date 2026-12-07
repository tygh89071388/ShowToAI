import $          from 'blingblingjs'
import hotkeys    from 'hotkeys-js'

import {
  Handles, Handle, Label, Overlay, Gridlines, Corners,
  Hotkeys, Metatip, Ally, Distance, BoxModel, Grip
} from '../'

import {
  Selectable, Moveable, Padding, Margin, EditText, Font,
  Flex, Search, ColorPicker, BoxShadow, HueShift, MetaTip,
  Guides, Screenshot, Position, Accessibility, Rotate, Sizing, draggable
} from '../../features/'
import { initExportFeature, teardownExportFeature } from '../../features/export'
import { finishAllTextEdits } from '../../features/text'

import {
  VisBugStyles,
  VisBugLightStyles,
  VisBugDarkStyles
} from '../styles.store'

import { buildVisBugModel }       from './model'
import * as Icons                 from './vis-bug.icons'
import { provideSelectorEngine }  from '../../features/search'
import { PluginRegistry }         from '../../plugins/_registry'
import {
  metaKey,
  isPolyfilledCE,
  constructibleStylesheetSupport,
  schemeRule
} from '../../utilities/'
import {
  t,
  getLocale,
  setLocale,
  getSupportedLocales,
  onLocaleChange,
} from '../../utilities/i18n'

export default class VisBug extends HTMLElement {
  constructor() {
    super()

    this.toolbar_model  = buildVisBugModel()
    this.$shadow        = this.attachShadow({mode: 'closed'})
    this.applyScheme    = schemeRule(
      this.$shadow,
      VisBugStyles, VisBugLightStyles, VisBugDarkStyles
    )
  }

  static get observedAttributes() {
    return ['color-scheme', 'locale']
  }

  connectedCallback() {
    this._tutsBaseURL = this.getAttribute('tutsBaseURL') || 'tuts'
    // <vis-bug tuts="off"> — text-only tips, for embeds that don't ship app/tuts/
    this._showTuts    = this.getAttribute('tuts') !== 'off'

    this.setup()

    this.selectorEngine = Selectable(this)
    this.colorPicker    = ColorPicker(this.$shadow, this.selectorEngine)
    this.exportFeature  = initExportFeature({
      visbug: this,
      shadowRoot: this.$shadow,
    })

    provideSelectorEngine(this.selectorEngine)

    this._unsubscribeLocale = onLocaleChange(() => {
      this.rebuildToolbar()
      if (this.getAttribute('locale') !== getLocale())
        this.setAttribute('locale', getLocale())
    })

    this.toolSelected($('[data-tool="guides"]', this.$shadow)[0])
  }

  disconnectedCallback() {
    this.deactivate_feature && this.deactivate_feature()
    this.cleanup()
    this.selectorEngine.disconnect()
    teardownExportFeature()
    hotkeys.unbind(
      Object.keys(this.toolbar_model).reduce((events, key) =>
        events += ',' + key, ''))
    hotkeys.unbind(`${metaKey}+/`)
    if (this._unsubscribeLocale) this._unsubscribeLocale()
    if (this._teardownLanguageSwitch) this._teardownLanguageSwitch()
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'color-scheme')
      this.applyScheme(newValue)

    if (name === 'locale' && newValue && newValue !== oldValue)
      setLocale(newValue)
  }

  setup() {
    this.$shadow.innerHTML = this.render()

    this.hasAttribute('color-mode')
      ? this.getAttribute('color-mode')
      : this.setAttribute('color-mode', 'hex')

    this.hasAttribute('color-scheme')
      ? this.getAttribute('color-scheme')
      : this.setAttribute('color-scheme', 'auto')

    this.setAttribute('popover', 'manual')
    this.showPopover && this.showPopover()

    this.wireToolbarInteractions()
    this.bindToolbarHotkeys()
    this.attachLanguageSwitch()

    hotkeys(`${metaKey}+/,${metaKey}+.`, e =>
      this.$shadow.host.style.display =
        this.$shadow.host.style.display === 'none'
          ? 'block'
          : 'none')
  }

  wireToolbarInteractions() {
    const main_ol = this.$shadow.querySelector('ol:not([colors])')
    const buttonPieces = $('li[data-tool], li[data-tool] *', main_ol)

    const clickEvent = (e) => {
      const target = e.currentTarget || e.target
      const toolButton = target.closest('[data-tool]')
      if (toolButton) this.toolSelected(toolButton) && e.stopPropagation();
    }

    Array.from(buttonPieces)
    .forEach(toolButton => {
      draggable({
        el:this,
        surface: toolButton,
        cursor: 'pointer',
        clickEvent: clickEvent
      })
    })

    draggable({
      el:this,
      surface: main_ol,
      cursor: 'grab',
    })
  }

  bindToolbarHotkeys() {
    Object.entries(this.toolbar_model).forEach(([key, value]) =>
      hotkeys(key, e => {
        e.preventDefault()
        this.toolSelected(
          $(`[data-tool="${value.tool}"]`, this.$shadow)[0]
        )
      })
    )
  }

  attachLanguageSwitch() {
    const trigger = this.$shadow.querySelector('[data-tool="language"]')
    if (!trigger) return

    const handler = e => {
      e.preventDefault()
      e.stopPropagation()
      this.language()
    }

    trigger.addEventListener('click', handler)
    this._teardownLanguageSwitch = () =>
      trigger.removeEventListener('click', handler)
  }

  showToast(message) {
    let toast = this.$shadow.querySelector('[data-showtoai-toast]')
    if (!toast) {
      toast = document.createElement('div')
      toast.setAttribute('data-showtoai-toast', '')
      toast.setAttribute('role', 'status')
      toast.setAttribute('aria-live', 'polite')
      if ('popover' in HTMLElement.prototype)
        toast.setAttribute('popover', 'manual')
      toast.style.cssText = [
        'position:fixed',
        'inset:20px auto auto 50%',
        'margin:0',
        'transform:translateX(-50%)',
        'z-index:2147483647',
        'width:max-content',
        'max-width:90vw',
        'padding:10px 18px',
        'border-radius:999px',
        'background:rgba(15,23,42,0.95)',
        'color:#f8fafc',
        'border:1px solid rgba(168,85,247,0.6)',
        'box-shadow:0 10px 30px rgba(0,0,0,0.38)',
        'font:600 14px/1.3 system-ui,-apple-system,"Noto Sans TC",sans-serif',
        'letter-spacing:0.01em',
        'pointer-events:none',
        'transition:opacity 0.2s ease, transform 0.2s ease',
        'opacity:0',
      ].join(';')
      this.$shadow.appendChild(toast)
    }

    toast.textContent = message
    if (toast.showPopover) {
      try { toast.showPopover() } catch (_) {}
    }
    toast.style.opacity = '1'
    toast.style.transform = 'translateX(-50%) translateY(0)'

    if (this._toastTimer) clearTimeout(this._toastTimer)
    this._toastTimer = setTimeout(() => {
      toast.style.opacity = '0'
      toast.style.transform = 'translateX(-50%) translateY(-6px)'
      setTimeout(() => {
        if (toast.style.opacity === '0' && toast.hidePopover) {
          try { toast.hidePopover() } catch (_) {}
        }
      }, 220)
    }, 2000)
  }

  rebuildToolbar() {
    const prevToolKey = this.active_tool && this.active_tool.dataset.tool
    const previousModelKeys = Object.keys(this.toolbar_model || {})

    if (previousModelKeys.length)
      hotkeys.unbind(previousModelKeys.join(','))

    if (this._teardownLanguageSwitch) {
      this._teardownLanguageSwitch()
      this._teardownLanguageSwitch = null
    }

    this.toolbar_model = buildVisBugModel()

    const oldMain = this.$shadow.querySelector('ol:not([colors])')
    const template = document.createElement('template')
    template.innerHTML = this.render().trim()
    const newMain = template.content.querySelector('ol:not([colors])')

    if (oldMain && newMain) {
      oldMain.replaceWith(newMain)
    } else {
      const preservedDialogs = Array.from(this.$shadow.querySelectorAll('dialog'))
      const reopenAfter = preservedDialogs.map(d => d.open || d.hasAttribute('open'))
      preservedDialogs.forEach(d => d.remove())
      this.$shadow.innerHTML = this.render()
      preservedDialogs.forEach((d, i) => {
        this.$shadow.appendChild(d)
        if (reopenAfter[i] && d.showModal) {
          try { d.showModal() } catch (_) {}
        }
      })
    }

    this.wireToolbarInteractions()
    this.bindToolbarHotkeys()
    this.attachLanguageSwitch()

    this.active_tool = null
    const next = prevToolKey
      ? $(`[data-tool="${prevToolKey}"]`, this.$shadow)[0]
      : $(`[data-tool="guides"]`, this.$shadow)[0]
    if (next) this.toolSelected(next)
  }

  cleanup() {
    this.hidePopover && this.hidePopover()

    Array.from(document.body.children)
      .filter(node => node.nodeName.includes('VISBUG'))
      .forEach(el => el.remove())

    this.teardown()

    document.querySelectorAll('[data-pseudo-select=true]')
      .forEach(el =>
        el.removeAttribute('data-pseudo-select'))
  }

  toolSelected(el) {
    finishAllTextEdits()

    if (typeof el === 'string')
      el = $(`[data-tool="${el}"]`, this.$shadow)[0]

    if (el.dataset.action === 'command') {
      this[el.dataset.tool]()
      return
    }

    if (this.active_tool && this.active_tool.dataset.tool === el.dataset.tool) return

    if (this.active_tool) {
      this.active_tool.attr('data-active', null)
      this.deactivate_feature()
    }

    el.attr('data-active', true)
    this.active_tool = el
    this[el.dataset.tool]()
  }

  render() {
    return `
      <visbug-hotkeys></visbug-hotkeys>
      <ol constructible-support="${constructibleStylesheetSupport ? 'false':'true'}">
        ${Object.entries(this.toolbar_model).reduce((list, [key, tool]) => {
          const plainLabel = String(tool.label).replace(/<[^>]+>/g, '').trim()
          const plainDesc = String(tool.description).replace(/<[^>]+>/g, '').trim()
          return `
          ${list}
          <li aria-label="${plainLabel}" aria-description="${plainDesc}" aria-hotkey="${key}" data-tool="${tool.tool}" data-action="${tool.action || 'tool'}" data-active="${key == 'g'}">
            ${tool.icon}
            ${this.demoTip({key, ...tool})}
          </li>
        `
        },'')}
        ${this.renderLanguageTool()}
      </ol>
      <ol colors>
        <li class="color" id="foreground" aria-label="Text" aria-description="Change the text color">
          <input type="color">
          ${Icons.color_text}
        </li>
        <li class="color" id="background" aria-label="Background or Fill" aria-description="Change the background color or fill of svg">
          <input type="color">
          ${Icons.color_background}
        </li>
        <li class="color" id="border" aria-label="Border or Stroke" aria-description="Change the border color or stroke of svg">
          <input type="color">
          ${Icons.color_border}
        </li>
      </ol>
    `
  }

  demoTip({key, tool, label, description, instruction}) {
    const TUT_WITH_GIF = new Set([
      'guides', 'inspector', 'accessibility', 'position',
      'margin', 'padding', 'align', 'move', 'hueshift',
      'boxshadow', 'font', 'text', 'search',
    ])

    const media = !this._showTuts
      ? ''
      : TUT_WITH_GIF.has(tool)
        ? `<img src="${this._tutsBaseURL}/${tool}.gif" alt="${description}" />`
        : `<div class="visbug-tut-placeholder" aria-hidden="true">${this.placeholderArt(tool)}</div>`

    return `
      <aside ${tool}>
        <figure>
          ${media}
          <figcaption>
            <h2>
              ${label}
              ${key ? `<span hotkey>${key}</span>` : ''}
            </h2>
            <p>${description}</p>
            ${instruction}
          </figcaption>
        </figure>
      </aside>
    `
  }

  placeholderArt(tool) {
    const palette = {
      rotate:   { gradient: ['#7c3aed', '#22d3ee'], glyph: '⟳' },
      export:   { gradient: ['#10b981', '#3b82f6'], glyph: '⤓' },
      language: { gradient: ['#f59e0b', '#ef4444'], glyph: 'A 文' },
    }
    const config = palette[tool] || { gradient: ['#6366f1', '#22d3ee'], glyph: '★' }
    return `
      <div style="position:relative;width:300px;max-width:100%;height:140px;display:flex;align-items:center;justify-content:center;
        background:linear-gradient(135deg, ${config.gradient[0]}, ${config.gradient[1]});
        color:#fff;font:600 36px/1 system-ui;border-radius:8px;letter-spacing:.08em;">
        <span style="text-shadow:0 1px 4px rgba(0,0,0,.25);">${config.glyph}</span>
      </div>
    `
  }

  renderLanguageTool() {
    const supported = getSupportedLocales()
    const current = getLocale()
    const labelMap = {
      'zh-TW': t('tool.language.zhTW'),
      'en':    t('tool.language.en'),
    }
    const options = supported.map(code => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;gap:12px;">
        <span style="font:500 13px/1.4 system-ui;">${labelMap[code] || code}</span>
        <span style="
          padding:2px 10px;border-radius:999px;font:600 12px/1.4 system-ui;white-space:nowrap;
          background:${code === current ? '#22d3ee' : 'transparent'};
          color:${code === current ? '#0f172a' : 'currentColor'};
          border:1px solid ${code === current ? '#22d3ee' : 'rgba(127,127,127,.4)'};
          opacity:${code === current ? '1' : '.55'};
        ">${code === current ? '✓ ' + code : code}</span>
      </div>
    `).join('')

    const desc = t('tool.language.desc')
    const label = t('tool.language.label')
    const instruction = `<div table>
      ${options}
      <div style="margin-top:8px;font:11px/1.5 system-ui;opacity:.75;">${t('tool.language.applyHint')}</div>
    </div>`

    const badgeText = current === 'zh-TW' ? '中' : 'EN'

    return `
      <li aria-label="${label} Tool" aria-description="${desc}" aria-hotkey="" data-tool="language" data-action="command" style="position:relative;">
        ${Icons.language}
        <span data-lang-badge style="position:absolute;right:1px;bottom:1px;padding:1px 4px;border-radius:4px;background:#6d28d9;color:#ffffff;font:700 10px/1.1 system-ui,sans-serif;letter-spacing:0;pointer-events:none;box-shadow:0 1px 3px rgba(0,0,0,0.35);">${badgeText}</span>
        ${this.demoTip({key: '', tool: 'language', label, description: desc, instruction})}
      </li>
    `
  }

  move() {
    this.deactivate_feature = Moveable(this.selectorEngine)
  }

  margin() {
    this.deactivate_feature = Margin(this.selectorEngine)
  }

  padding() {
    this.deactivate_feature = Padding(this.selectorEngine)
  }

  font() {
    this.deactivate_feature = Font(this.selectorEngine)
  }

  text() {
    this.selectorEngine.onSelectedUpdate(EditText)
    this.deactivate_feature = () =>
      this.selectorEngine.removeSelectedCallback(EditText)
  }

  align() {
    this.deactivate_feature = Flex(this.selectorEngine)
  }

  search() {
    this.deactivate_feature = Search($('[data-tool="search"]', this.$shadow))
  }

  boxshadow() {
    this.deactivate_feature = BoxShadow(this.selectorEngine)
  }

  hueshift() {
    this.deactivate_feature = HueShift({
      Color:  this.colorPicker,
      Visbug: this.selectorEngine,
    })
  }

  inspector() {
    this.deactivate_feature = MetaTip(this.selectorEngine)
  }

  accessibility() {
    this.deactivate_feature = Accessibility(this.selectorEngine)
  }

  guides() {
    this.deactivate_feature = Guides(this.selectorEngine)
  }

  screenshot() {
    this.deactivate_feature = Screenshot()
  }

  export() {
    this.exportFeature.showModal()
  }

  language() {
    const now = Date.now()
    if (this._lastLangSwitchAt && now - this._lastLangSwitchAt < 80) return
    this._lastLangSwitchAt = now

    const locales = getSupportedLocales()
    const next = locales[(locales.indexOf(getLocale()) + 1) % locales.length]
    setLocale(next)
    this.showToast(`🌐 ${t('tool.language.switched')}`)
  }

  exportSession(format = 'json') {
    return this.exportFeature.serialize(format)
  }

  position() {
    let feature = Position()
    this.selectorEngine.onSelectedUpdate(feature.onNodesSelected)
    this.deactivate_feature = () => {
      this.selectorEngine.removeSelectedCallback(feature.onNodesSelected)
      feature.disconnect()
    }
  }

  rotate() {
    this.deactivate_feature = Rotate(this.selectorEngine)
  }

  sizing() {
    this.deactivate_feature = Sizing(this.selectorEngine)
  }

  execCommand(command) {
    const query = `/${command}`

    if (PluginRegistry.has(query))
      return PluginRegistry.get(query)({
        selected: this.selectorEngine.selection(),
        query
      })

    return Promise.resolve(new Error("Query not found"))
  }

  get activeTool() {
    return this.active_tool.dataset.tool
  }
}

customElements.define('vis-bug', VisBug)
