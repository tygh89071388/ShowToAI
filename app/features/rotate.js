import hotkeys from 'hotkeys-js'

const key_events = 'up,down,left,right,shift+up,shift+down,shift+left,shift+right'

const getCurrentRotation = el => {
  const transform = el.style.transform || ''
  const match = transform.match(/rotate\((-?[\d.]+)deg\)/)
  return match ? parseFloat(match[1]) : 0
}

const applyRotation = (el, degrees) => {
  const transform = (el.style.transform || '').trim()

  if (degrees === 0) {
    el.style.transform = transform
      .replace(/\s*rotate\([^)]+\)/, '')
      .trim() || null
    return
  }

  const rotateValue = `rotate(${degrees}deg)`

  el.style.transform = transform.includes('rotate(')
    ? transform.replace(/rotate\([^)]+\)/, rotateValue)
    : transform
      ? `${transform} ${rotateValue}`
      : rotateValue
}

export function Rotate(selectorEngine) {
  hotkeys(key_events, (e, handler) => {
    if (e.cancelBubble) return

    e.preventDefault()
    e.stopPropagation()

    const direction = handler.key.replace(/^shift\+/, '')
    selectorEngine.selection().forEach(el =>
      rotateElement(el, direction, e.shiftKey || handler.key.startsWith('shift+')))
  })

  return () => {
    hotkeys.unbind(key_events)
  }
}

function rotateElement(el, direction, shiftKey) {
  const step = shiftKey ? 15 : 1
  const current = getCurrentRotation(el)

  const delta = (direction === 'right' || direction === 'down')
    ? step
    : -step

  const angle = ((current + delta) % 360 + 360) % 360

  applyRotation(el, angle === 0 && current !== 0 ? 0 : angle)
}
