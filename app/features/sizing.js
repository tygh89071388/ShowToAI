import hotkeys from 'hotkeys-js'

const key_events = 'up,down,left,right,shift+up,shift+down,shift+left,shift+right'

const FIT_CYCLE = ['cover', 'contain', 'fill', '']

/** 目前的 max-width 百分比；沒設過就用「相對父層實際佔多寬」當起點 */
const currentWidthPercent = el => {
  const inline = /^(\d+(?:\.\d+)?)%$/.exec((el.style.maxWidth || '').trim())
  if (inline) return parseFloat(inline[1])

  const parent = el.parentElement
  const parentWidth = parent ? parent.getBoundingClientRect().width : 0
  const ownWidth = el.getBoundingClientRect().width
  if (!parentWidth || !ownWidth) return 100

  return Math.min(100, Math.max(5, Math.round(ownWidth / parentWidth * 100)))
}

const setWidthPercent = (el, percent) => {
  if (percent >= 100) {
    el.style.maxWidth = null
    return
  }
  el.style.maxWidth = `${Math.round(percent * 10) / 10}%`
}

const fitTargets = el => {
  if (el.matches('img, video, canvas, svg')) return [el]
  const nested = [...el.querySelectorAll('img, video, canvas')]
  return nested.length ? nested : [el]
}

const cycleObjectFit = (el, backwards) => {
  fitTargets(el).forEach(target => {
    const current = (target.style.objectFit || '').trim()
    const index = FIT_CYCLE.indexOf(current)
    const from = index === -1 ? FIT_CYCLE.length - 1 : index
    const next = FIT_CYCLE[
      (from + (backwards ? -1 : 1) + FIT_CYCLE.length) % FIT_CYCLE.length
    ]
    target.style.objectFit = next || null
  })
}

export function Sizing(selectorEngine) {
  hotkeys(key_events, (e, handler) => {
    if (e.cancelBubble) return

    e.preventDefault()
    e.stopPropagation()

    const key = handler.key.split('+').pop()
    const fine = e.shiftKey

    selectorEngine.selection().forEach(el => {
      if (key === 'left' || key === 'right') {
        const step = fine ? 1 : 5
        const delta = key === 'right' ? step : -step
        setWidthPercent(el, Math.min(100, Math.max(5, currentWidthPercent(el) + delta)))
        return
      }
      cycleObjectFit(el, key === 'down')
    })
  })

  return () => {
    hotkeys.unbind(key_events)
  }
}
