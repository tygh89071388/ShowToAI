import $ from 'blingblingjs'
import hotkeys from 'hotkeys-js'
import { showHideNodeLabel } from '../utilities/'
import { rememberTextBaseline, recordTextChange } from './export'

const removeEditability = ({target}) => {
  if (!target || !target.hasAttribute('data-showtoai-editing')) return
  recordTextChange(target)
  target.removeAttribute('contenteditable')
  target.removeAttribute('spellcheck')
  target.removeAttribute('data-showtoai-editing')
  target.removeEventListener('blur', removeEditability)
  target.removeEventListener('keydown', stopBubbling)
  if (!document.querySelector('[data-showtoai-editing="true"]'))
    hotkeys.unbind('escape,esc')
}

const stopBubbling = e => {
  if (e.key === 'Escape' || e.code === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    const target = e.currentTarget || e.target
    removeEditability({ target })
    if (target && typeof target.blur === 'function') target.blur()
    const sel = window.getSelection && window.getSelection()
    if (sel && sel.removeAllRanges) sel.removeAllRanges()
    return
  }
  e.stopPropagation()
}

export const finishAllTextEdits = () => {
  const editing = Array.from(document.querySelectorAll('[data-showtoai-editing="true"]'))
  editing.forEach(target => {
    removeEditability({ target })
    if (typeof target.blur === 'function') target.blur()
  })
  const sel = window.getSelection && window.getSelection()
  if (sel && sel.removeAllRanges) sel.removeAllRanges()
  return editing.length > 0
}

const cleanup = () => {
  finishAllTextEdits()
}

export function EditText(elements) {
  if (!elements.length) return

  elements.map(el => {
    let $el = $(el)

    rememberTextBaseline(el)
    $el.attr({
      contenteditable: true,
      spellcheck: true,
      'data-showtoai-editing': 'true',
    })
    el.focus()
    showHideNodeLabel(el, true)

    $el.on('keydown', stopBubbling)
    $el.on('blur', removeEditability)
  })

  hotkeys('escape,esc', cleanup)
}
