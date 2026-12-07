import * as Icons from './vis-bug.icons'
import { metaKey, altKey } from '../../utilities/'
import { t, getLocale } from '../../utilities/i18n'

const fmtLabel = (labelKey, hotkey) => {
  const name = t(labelKey)
  return getLocale() === 'zh-TW'
    ? `<span>${name}（<u>${hotkey}</u>）</span>`
    : `<span>${name} (<u>${hotkey}</u>)</span>`
}

// label on the left, shortcut chip on the right — the two-column grid in
// vis-bug.element.css already separates them, so no colon needed
const row = (label, hint) =>
  `<div><b>${label}</b><span>${hint}</span></div>`

export const buildVisBugModel = () => ({
  g: {
    tool:        'guides',
    icon:        Icons.guides,
    label:       fmtLabel('tool.guides.label', 'G'),
    description: t('tool.guides.desc'),
    instruction: `<div table>
                    ${row(t('tool.guides.hover'), t('tool.guides.hoverHint'))}
                    ${row(t('tool.guides.measure'), t('tool.guides.measureHint'))}
                    ${row(t('tool.guides.measureMulti'), t('tool.guides.measureMultiHint'))}
                    ${row(t('tool.guides.clear'), t('tool.guides.clearHint'))}
                  </div>`,
  },
  i: {
    tool:        'inspector',
    icon:        Icons.inspector,
    label:       fmtLabel('tool.inspector.label', 'I'),
    description: t('tool.inspector.desc'),
    instruction: `<div table>
                    ${row(t('tool.inspector.pin'), t('tool.inspector.pinHint'))}
                    ${row(t('tool.inspector.pinMulti'), t('tool.inspector.pinMultiHint'))}
                    ${row(t('tool.inspector.movePanel'), t('tool.inspector.movePanelHint'))}
                    ${row(t('tool.guides.clear'), t('tool.guides.clearHint'))}
                  </div>`,
  },
  x: {
    tool:        'accessibility',
    icon:        Icons.accessibility,
    label:       t('tool.accessibility.label'),
    description: t('tool.accessibility.desc'),
    instruction: `<div table>
                    ${row(t('tool.inspector.pin'), t('tool.inspector.pinHint'))}
                    ${row(t('tool.inspector.pinMulti'), t('tool.inspector.pinMultiHint'))}
                    ${row(t('tool.guides.clear'), t('tool.guides.clearHint'))}
                  </div>`,
  },
  l: {
    tool:        'position',
    icon:        Icons.position,
    label:       t('tool.position.label'),
    description: t('tool.position.desc'),
    instruction: `<div table>
                    ${row(t('tool.position.nudge'), t('tool.position.nudgeHint'))}
                    ${row(t('tool.position.drag'), t('tool.position.dragHint'))}
                    ${row(t('tool.position.restore'), `${metaKey} + z`)}
                    ${row(t('tool.position.clearStyles'), `${altKey} + delete`)}
                  </div>`,
  },
  m: {
    tool:        'margin',
    icon:        Icons.margin,
    label:       fmtLabel('tool.margin.label', 'M'),
    description: t('tool.margin.desc'),
    instruction: `<div table>
                    ${row(t('tool.margin.inc'), '◀ ▶ ▲ ▼')}
                    ${row(t('tool.margin.dec'), `${altKey} + ◀ ▶ ▲ ▼`)}
                    ${row(t('tool.margin.both'), `${metaKey} + ▲ ▼`)}
                    ${row(t('tool.tutorial'), t('tool.tutorialHint'))}
                  </div>`,
  },
  p: {
    tool:        'padding',
    icon:        Icons.padding,
    label:       fmtLabel('tool.padding.label', 'P'),
    description: t('tool.padding.desc'),
    instruction: `<div table>
                    ${row(t('tool.padding.inc'), '◀ ▶ ▲ ▼')}
                    ${row(t('tool.padding.dec'), `${altKey} + ◀ ▶ ▲ ▼`)}
                    ${row(t('tool.padding.both'), `${metaKey} + ▲ ▼`)}
                    ${row(t('tool.tutorial'), t('tool.tutorialHint'))}
                  </div>`,
  },
  a: {
    tool:        'align',
    icon:        Icons.align,
    label:       fmtLabel('tool.align.label', 'A'),
    description: t('tool.align.desc'),
    instruction: `<div table>
                    ${row(t('tool.align.row'), `${metaKey} + ▼`)}
                    ${row(t('tool.align.col'), `${metaKey} + ▶`)}
                    ${row(t('tool.align.alignment'), '◀ ▶ ▲ ▼')}
                    ${row(t('tool.align.distribute'), 'Shift + ◀ ▶')}
                    ${row(t('tool.align.order'), `${metaKey} + shift + ◀ ▶`)}
                    ${row(t('tool.align.wrap'), `${metaKey} + shift + ▲ ▼`)}
                    ${row(t('tool.tutorial'), t('tool.tutorialHint'))}
                  </div>`,
  },
  v: {
    tool:        'move',
    icon:        Icons.move,
    label:       fmtLabel('tool.move.label', 'V'),
    description: t('tool.move.desc'),
    instruction: `<div table>
                    ${row(t('tool.move.sibling'), t('tool.move.siblingHintA'))}
                    ${row(t('tool.move.sibling'), t('tool.move.siblingHintB'))}
                    ${row(t('tool.move.outOf'), '▲')}
                    ${row(t('tool.move.intoChild'), '▼')}
                    ${row(t('tool.tutorial'), t('tool.tutorialHint'))}
                  </div>`,
  },
  h: {
    tool:        'hueshift',
    icon:        Icons.hueshift,
    label:       fmtLabel('tool.hueshift.label', 'H'),
    description: t('tool.hueshift.desc'),
    instruction: `<div table>
                    ${row(t('tool.hueshift.sat'), '◀ ▶')}
                    ${row(t('tool.hueshift.lum'), '▲ ▼')}
                    ${row(t('tool.hueshift.hue'), `${metaKey} + ▲ ▼`)}
                    ${row(t('tool.hueshift.alpha'), `${metaKey} + ◀ ▶`)}
                    ${row(t('tool.tutorial'), t('tool.tutorialHint'))}
                  </div>`,
  },
  r: {
    tool:        'rotate',
    icon:        Icons.rotate,
    label:       fmtLabel('tool.rotate.label', 'R'),
    description: t('tool.rotate.desc'),
    instruction: `<div table>
                    ${row(t('tool.rotate.one'), '◀ ▶ ▲ ▼')}
                    ${row(t('tool.rotate.fifteen'), 'Shift + ◀ ▶ ▲ ▼')}
                  </div>`,
  },
  w: {
    tool:        'sizing',
    icon:        Icons.sizing,
    label:       fmtLabel('tool.sizing.label', 'W'),
    description: t('tool.sizing.desc'),
    instruction: `<div table>
                    ${row(t('tool.sizing.width'), '◀ ▶')}
                    ${row(t('tool.sizing.widthFine'), 'Shift + ◀ ▶')}
                    ${row(t('tool.sizing.fit'), '▲ ▼')}
                  </div>`,
  },
  d: {
    tool:        'boxshadow',
    icon:        Icons.boxshadow,
    label:       fmtLabel('tool.boxshadow.label', 'D'),
    description: t('tool.boxshadow.desc'),
    instruction: `<div table>
                    ${row(t('tool.boxshadow.offset'), '◀ ▶ ▲ ▼')}
                    ${row(t('tool.boxshadow.blur'), `${altKey} + ▲ ▼`)}
                    ${row(t('tool.boxshadow.spread'), `${altKey} + ◀ ▶`)}
                    ${row(t('tool.boxshadow.alpha'), `${metaKey} + ◀ ▶`)}
                  </div>`,
  },
  f: {
    tool:        'font',
    icon:        Icons.font,
    label:       fmtLabel('tool.font.label', 'F'),
    description: t('tool.font.desc'),
    instruction: `<div table>
                    ${row(t('tool.font.size'), '▲ ▼')}
                    ${row(t('tool.font.align'), '◀ ▶')}
                    ${row(t('tool.font.lineHeight'), 'Shift + ▲ ▼')}
                    ${row(t('tool.font.letterSpacing'), 'Shift + ◀ ▶')}
                    ${row(t('tool.font.weight'), `${metaKey} + ▲ ▼`)}
                    ${row(t('tool.tutorial'), t('tool.tutorialHint'))}
                  </div>`,
  },
  e: {
    tool:        'text',
    icon:        Icons.text,
    label:       fmtLabel('tool.text.label', 'E'),
    description: t('tool.text.desc'),
    instruction: '',
  },
  o: {
    tool:        'export',
    icon:        Icons.export_icon,
    label:       fmtLabel('tool.export.label', 'O'),
    description: t('tool.export.desc'),
    instruction: `<div table>
                    ${row(t('tool.export.openExport'), t('tool.export.openHint'))}
                    ${row(t('tool.export.formats'), t('tool.export.formatsHint'))}
                    ${row(t('tool.export.undo'), `${metaKey} + z`)}
                  </div>`,
    action:      'command',
  },
  s: {
    tool:        'search',
    icon:        Icons.search,
    label:       fmtLabel('tool.search.label', 'S'),
    description: t('tool.search.desc'),
    instruction: '',
  },
})

export const VisBugModel = buildVisBugModel()
