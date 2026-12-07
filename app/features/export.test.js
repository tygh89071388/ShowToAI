import test from 'ava'

import { setupPptrTab, changeMode, pptrMetaKey } from '../../tests/helpers'

const styleTarget = '[intro] b'

const getExportPayload = page =>
  page.evaluate(() =>
    JSON.parse(document.querySelector('vis-bug').exportSession('json')))

const getExportText = (page, format) =>
  page.evaluate(formatName =>
    document.querySelector('vis-bug').exportSession(formatName)
  , format)

test.beforeEach(async t => {
  await setupPptrTab(t)
})

test.afterEach(async t => {
  const { page, browser } = t.context
  await page.close()
  await browser.close()
})

test('Export captures style diffs', async t => {
  const { page } = t.context

  await changeMode({ tool: 'font', page })
  await page.click(styleTarget)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')

  const payload = await getExportPayload(page)
  const styleChange = payload.changes.find(change => change.type === 'style')
  const cssExport = await getExportText(page, 'css')

  t.truthy(styleChange)
  t.true(styleChange.diffs.some(diff => diff.property === 'font-size'))
  t.true(cssExport.includes('font-size'))
})

test('Export captures text edits', async t => {
  const { page } = t.context
  const before = await page.$eval(styleTarget, el => el.innerHTML)

  await changeMode({ tool: 'text', page })
  await page.click(styleTarget)
  await page.keyboard.type('foo')
  await page.keyboard.press('Escape')

  const payload = await getExportPayload(page)
  const textChange = payload.changes.find(change => change.type === 'text')

  t.truthy(textChange)
  t.is(textChange.before, before)
  t.true(textChange.after.includes('foo'))
})

test('Export captures duplicate and delete operations', async t => {
  const { page } = t.context
  const metaKey = await pptrMetaKey(page)

  await page.click(styleTarget)
  await page.keyboard.down(metaKey)
  await page.keyboard.press('d')
  await page.keyboard.up(metaKey)
  await page.keyboard.press('Delete')

  const payload = await getExportPayload(page)

  t.truthy(payload.changes.find(change => change.type === 'duplicate'))
  t.truthy(payload.changes.find(change => change.type === 'delete'))
})

test('Export captures move operations', async t => {
  const { page } = t.context

  await changeMode({ tool: 'move', page })
  await page.click(styleTarget)
  await page.keyboard.press('ArrowLeft')

  const payload = await getExportPayload(page)
  const moveChange = payload.changes.find(change => change.type === 'move')

  t.truthy(moveChange)
  t.not(moveChange.before.index, moveChange.after.index)
})

test('Export captures image swaps', async t => {
  const { page } = t.context

  await page.evaluate(() => {
    const source = document.querySelector('img[src$="hero-3.svg"]')
    const target = document.querySelector('img[src$="hero-4.svg"]')
    const transfer = new DataTransfer()

    source.dispatchEvent(new DragEvent('dragstart', {
      bubbles: true,
      cancelable: true,
      dataTransfer: transfer,
    }))

    target.dispatchEvent(new DragEvent('drop', {
      bubbles: true,
      cancelable: true,
      dataTransfer: transfer,
    }))

    document.body.dispatchEvent(new DragEvent('dragend', {
      bubbles: true,
      cancelable: true,
      dataTransfer: transfer,
    }))
  })

  const payload = await getExportPayload(page)
  const imageChange = payload.changes.find(change => change.type === 'image')

  t.truthy(imageChange)
  t.true(imageChange.after.src.includes('hero-3.svg'))
})

test('Export ignores unrelated animated noise', async t => {
  const { page } = t.context

  await page.evaluate(() => {
    const carousel = document.createElement('div')
    carousel.id = 'carousel-track'
    document.body.appendChild(carousel)

    let index = 0
    window.__carouselTimer = window.setInterval(() => {
      carousel.style.transform = `translateX(${index++}px)`
    }, 16)
  })

  await changeMode({ tool: 'font', page })
  await page.click(styleTarget)
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(120)
  await page.keyboard.press('Escape')

  const payload = await getExportPayload(page)

  t.false(payload.changes.some(change =>
       (change.selector || '').includes('#carousel-track')
    || (change.domPath || '').includes('#carousel-track')
  ))

  await page.evaluate(() =>
    window.clearInterval(window.__carouselTimer))
})

test('Export captures AI prompt with intro, summary and per-change details', async t => {
  const { page } = t.context

  await changeMode({ tool: 'font', page })
  await page.click(styleTarget)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')

  const aiPrompt = await getExportText(page, 'ai-prompt')

  t.true(aiPrompt.length > 0)
  t.true(/VisBug/i.test(aiPrompt) || /視覺修改/.test(aiPrompt))
  t.true(/Detailed changes|詳細變更/.test(aiPrompt))
  t.true(/font-size/.test(aiPrompt))
  t.true(/What I want you to do|請你做什麼/.test(aiPrompt))
})

test('Hold Backquote previews original then releases back to modified', async t => {
  const { page } = t.context

  const baselineInline = await page.$eval(styleTarget, el => el.style.fontSize || '')

  await changeMode({ tool: 'font', page })
  await page.click(styleTarget)
  await page.keyboard.press('ArrowUp')

  const modifiedInline = await page.$eval(styleTarget, el => el.style.fontSize || '')
  t.not(modifiedInline, baselineInline)
  t.not(modifiedInline, '')

  await page.keyboard.down('Backquote')
  await page.waitForTimeout(50)

  const previewInline = await page.$eval(styleTarget, el => el.style.fontSize || '')
  t.is(previewInline, baselineInline)

  await page.keyboard.up('Backquote')
  await page.waitForTimeout(50)

  const restoredInline = await page.$eval(styleTarget, el => el.style.fontSize || '')
  t.is(restoredInline, modifiedInline)

  await page.keyboard.press('Escape')
})

test('Exported selector stays usable after reload', async t => {
  const { page } = t.context
  const originalText = await page.$eval(styleTarget, el => el.textContent.trim())

  await changeMode({ tool: 'font', page })
  await page.click(styleTarget)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')

  const payload = await getExportPayload(page)
  const styleChange = payload.changes.find(change => change.type === 'style')

  await page.reload({ waitUntil: 'networkidle0' })
  await page.evaluate(() =>
    document.body.setAttribute('testing', true))
  await page.waitForSelector('vis-bug')

  const reloadedText = await page.$eval(styleChange.selector, el => el.textContent.trim())

  t.is(reloadedText, originalText)
})
