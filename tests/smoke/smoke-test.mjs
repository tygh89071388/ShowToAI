// Headless-browser smoke test for the VisBug fork. Attaches <vis-bug> to a bare
// test page and checks: the custom element + toolbar render, i18n (zh-TW/en)
// renders translated strings, export change-capture + dialog (with the 5th,
// purple "Copy AI Prompt" button) work, and hold-to-preview (Backquote) reverts
// then restores an inline style. Run: node tests/smoke/smoke-test.mjs, or
// `npm run test:smoke` (also runs regression-test.mjs).
//
// Three environment gotchas hit while writing this (full detail in regression-test.mjs):
//   1. file:// + <script type=module src=file://...> fails Chromium's strict
//      MIME-type check for module scripts (file:// has no real Content-Type).
//      Fix: page.addScriptTag({path, type:'module'}) — reads via fs and injects
//      as inline script text, bypassing the network/MIME layer entirely. The
//      real extension is unaffected since chrome-extension:// URLs get a
//      correct MIME type from Chromium's own resource loader.
//   2. This machine's Chromium defaults navigator.language to the OS locale
//      (zh-TW here), not en-US — any locale-sensitive test/screenshot must
//      force locale explicitly via localStorage on every side being compared,
//      never rely on "default".
//   3. A scripted `new KeyboardEvent('keydown', {keyCode: N})` does not
//      reliably carry a working keyCode in Chromium (non-standard ctor
//      field) — hotkeys-js reads event.keyCode/which and silently sees
//      nothing. Use page.keyboard.press() for anything that needs a real
//      keypress.

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')

const URL = `file://${path.join(__dirname, 'smoke-test.html')}`
const BUNDLE_PATH = path.join(REPO_ROOT, 'app/bundle.min.js')

const results = []
const consoleErrors = []

const record = (name, pass, evidence) => {
  results.push({ name, pass, evidence })
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name} :: ${evidence}`)
}

const withTimeout = (promise, ms, label) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`TIMEOUT: ${label} after ${ms}ms`)), ms)),
])

// bundle.min.js is a self-contained ES module (no bare imports survive the rollup
// prod build). addScriptTag({path,type:'module'}) reads it via fs and injects it
// as inline script text — see gotcha #1 above. Must be called fresh after every
// navigation/reload since customElements registry resets on each.
const loadBundleAndAttach = async page => {
  await withTimeout(page.addScriptTag({ path: BUNDLE_PATH, type: 'module' }), 8000, 'addScriptTag(bundle)')
  await withTimeout(page.evaluate(() => window.__attachVisBug()), 8000, '__attachVisBug')
  await withTimeout(
    page.waitForFunction(
      () => window.__vb && window.__vb.$shadow && window.__vb.$shadow.querySelector('li[data-tool]'),
      { timeout: 5000 }
    ),
    6000,
    'waitForFunction(toolbar ready)'
  )
}

;(async () => {
  const hardWatchdog = setTimeout(() => {
    console.log('HARD WATCHDOG TIMEOUT (60s) — script stuck, forcing exit')
    process.exit(3)
  }, 60000)

  let browser
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--allow-file-access-from-files', '--no-sandbox', '--disable-setuid-sandbox'],
    })
  } catch (e) {
    console.error('launch with full args failed, retrying minimal:', e.message)
    browser = await puppeteer.launch({
      headless: true,
      args: ['--allow-file-access-from-files', '--no-sandbox'],
    })
  }

  const page = await browser.newPage()
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(`[console] ${msg.text()}`)
  })
  page.on('pageerror', err => consoleErrors.push(`[pageerror] ${err.message}`))

  // ---------- a. custom element + toolbar ----------
  await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'page.goto')
  await loadBundleAndAttach(page)

  const basic = await page.evaluate(() => {
    const defined = !!customElements.get('vis-bug')
    const vb = window.__vb
    const buttons = vb.$shadow.querySelectorAll('ol:not([colors]) li[data-tool]')
    return {
      defined,
      buttonCount: buttons.length,
      toolNames: Array.from(buttons).map(b => b.dataset.tool),
    }
  })
  record(
    'a. customElements.get(vis-bug) + toolbar buttons',
    basic.defined && basic.buttonCount > 5,
    `defined=${basic.defined}, buttonCount=${basic.buttonCount}, tools=[${basic.toolNames.join(',')}]`
  )

  // ---------- c./e. export capture + hold-to-preview ----------
  const exportResult = await page.evaluate(async () => {
    const vb = window.__vb
    const target = document.querySelector('#target')
    try {
      vb.selectorEngine.select(target)
      target.style.color = 'rgb(255, 0, 0)'
      const beforePreviewColor = target.style.color

      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Backquote', bubbles: true, cancelable: true }))
      const duringPreviewColor = target.style.color

      document.dispatchEvent(new KeyboardEvent('keyup', { code: 'Backquote', bubbles: true, cancelable: true }))
      const afterPreviewColor = target.style.color

      vb.selectorEngine.unselect_all()

      const summary = vb.exportFeature.summary()
      const json = vb.exportSession('json')
      const parsed = JSON.parse(json)

      return {
        ok: true,
        beforePreviewColor,
        duringPreviewColor,
        afterPreviewColor,
        summary,
        changeCount: parsed.metadata.changeCount,
        elementCount: parsed.metadata.elementCount,
        firstDiffs: parsed.changes[0] ? parsed.changes[0].diffs : null,
      }
    } catch (e) {
      return { ok: false, error: e.message, stack: e.stack }
    }
  })

  record(
    'e. hold-to-preview reverts style on keydown and restores on keyup',
    exportResult.ok
      && exportResult.beforePreviewColor === 'rgb(255, 0, 0)'
      && exportResult.duringPreviewColor === ''
      && exportResult.afterPreviewColor === 'rgb(255, 0, 0)',
    exportResult.ok
      ? `before=${exportResult.beforePreviewColor} during(held)=${JSON.stringify(exportResult.duringPreviewColor)} after(released)=${exportResult.afterPreviewColor}`
      : `threw: ${exportResult.error}`
  )

  record(
    'c. export capture: change recorded after select+style-edit+unselect',
    exportResult.ok && exportResult.changeCount >= 1 && exportResult.elementCount >= 1,
    exportResult.ok
      ? `changeCount=${exportResult.changeCount} elementCount=${exportResult.elementCount} firstDiffs=${JSON.stringify(exportResult.firstDiffs)}`
      : `threw: ${exportResult.error}`
  )

  // ---------- d. export dialog opens with AI prompt button (5th button, purple) ----------
  const dialogResult = await page.evaluate(() => {
    const vb = window.__vb
    try {
      vb.export()
      const dialog = vb.$shadow.querySelector('dialog')
      const buttons = dialog ? Array.from(dialog.querySelectorAll('button')) : []
      const aiBtn = dialog ? dialog.querySelector('[data-export-copy="ai"]') : null
      return {
        ok: true,
        dialogExists: !!dialog,
        dialogOpen: dialog ? (dialog.open === true || dialog.hasAttribute('open')) : false,
        buttonCount: buttons.length,
        aiButtonIndex: aiBtn ? buttons.indexOf(aiBtn) : -1,
        aiButtonIsPurple: aiBtn ? /#(7c3aed|a855f7|6d28d9)/i.test(aiBtn.getAttribute('style') || '') : false,
        aiButtonLabel: aiBtn ? aiBtn.textContent.trim() : null,
      }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  })

  record(
    'd. export dialog opens with AI-prompt copy button (5th, purple)',
    dialogResult.ok && dialogResult.dialogExists && dialogResult.dialogOpen
      && dialogResult.aiButtonIndex === 4 && dialogResult.aiButtonIsPurple,
    dialogResult.ok
      ? `dialogOpen=${dialogResult.dialogOpen} buttonCount=${dialogResult.buttonCount} aiButtonIndex=${dialogResult.aiButtonIndex}(0-based) purple=${dialogResult.aiButtonIsPurple} label="${dialogResult.aiButtonLabel}"`
      : `threw: ${dialogResult.error}`
  )

  // ---------- b. i18n: reload with locale in localStorage, verify translated strings ----------
  const testLocale = async locale => {
    await page.evaluate(loc => localStorage.setItem('visbug-locale', loc), locale)
    await withTimeout(page.reload({ waitUntil: 'load' }), 15000, `reload(${locale})`)
    await loadBundleAndAttach(page)
    return page.evaluate(() => {
      const vb = window.__vb
      const guidesLi = vb.$shadow.querySelector('li[data-tool="guides"]')
      const langLi = vb.$shadow.querySelector('li[data-tool="language"]')
      return {
        guidesDesc: guidesLi ? guidesLi.getAttribute('aria-description') : null,
        langDesc: langLi ? langLi.getAttribute('aria-description') : null,
        storedLocale: localStorage.getItem('visbug-locale'),
      }
    })
  }

  const zh = await testLocale('zh-TW')
  record(
    'b. i18n zh-TW renders Chinese toolbar strings',
    zh.guidesDesc === '驗證對齊與測量距離' && zh.storedLocale === 'zh-TW',
    `guidesDesc="${zh.guidesDesc}" langDesc="${zh.langDesc}" storedLocale=${zh.storedLocale}`
  )

  const en = await testLocale('en')
  record(
    'b. i18n en renders English toolbar strings (switch back)',
    en.guidesDesc === 'Verify alignment & measure distances' && en.storedLocale === 'en',
    `guidesDesc="${en.guidesDesc}" langDesc="${en.langDesc}" storedLocale=${en.storedLocale}`
  )

  await browser.close()
  clearTimeout(hardWatchdog)

  console.log('\n=== SUMMARY ===')
  results.forEach(r => console.log(`${r.pass ? 'PASS' : 'FAIL'} | ${r.name} | ${r.evidence}`))
  console.log('\n=== CONSOLE/PAGE ERRORS ===')
  if (consoleErrors.length === 0) console.log('(none)')
  else consoleErrors.forEach(e => console.log(e))

  const anyFail = results.some(r => !r.pass)
  process.exit(anyFail ? 1 : 0)
})().catch(e => {
  console.error('SCRIPT CRASHED:', e.message)
  console.error(e.stack)
  process.exit(2)
})
