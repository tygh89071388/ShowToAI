// Regenerates the README demo screenshots in docs/demo/: toolbar-overview.png,
// export-dialog.png (English), export-dialog-zh.png (Traditional Chinese). Not
// part of `npm run test:smoke` — this produces image output, not pass/fail
// checks. Run: node tests/smoke/screenshot.mjs.
//
// Gotcha: this machine's Chromium defaults navigator.language to zh-TW (OS
// locale), not en-US. The "English" page must force locale via localStorage
// explicitly, or it silently renders zh-TW too — the first run of this script
// did exactly that and produced byte-identical en/zh dialog screenshots before
// the fix below was added.

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')

const URL = `file://${path.join(__dirname, 'demo-page.html')}`
const BUNDLE_PATH = path.join(REPO_ROOT, 'app/bundle.min.js')
const OUT_DIR = path.join(REPO_ROOT, 'docs/demo')

const withTimeout = (promise, ms, label) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`TIMEOUT: ${label} after ${ms}ms`)), ms)),
])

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
  // :host has a 0.3s present-yourself opacity/transform-in animation; wait it out
  // so screenshots don't catch the toolbar mid fade/slide-in.
  await new Promise(res => setTimeout(res, 500))
}

const makeSampleEdits = page => page.evaluate(() => {
  const vb = window.__vb
  const edit = (id, styleFn) => {
    const el = document.getElementById(id)
    vb.selectorEngine.select(el)
    styleFn(el)
    vb.selectorEngine.unselect_all()
  }
  edit('sample-heading', el => { el.style.color = 'rgb(96, 165, 250)' })
  edit('sample-text', el => { el.style.fontSize = '15px' })
  edit('sample-btn', el => {
    el.style.background = 'linear-gradient(135deg, rgb(168, 85, 247), rgb(139, 92, 246))'
    el.style.padding = '12px 26px'
  })
})

;(async () => {
  const hardWatchdog = setTimeout(() => {
    console.log('HARD WATCHDOG TIMEOUT (60s) — forcing exit')
    process.exit(3)
  }, 60000)

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--allow-file-access-from-files', '--no-sandbox', '--disable-setuid-sandbox'],
  })

  const shots = []

  // ---------- English: toolbar overview + export dialog ----------
  {
    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 })
    await page.evaluateOnNewDocument(() => {
      try { localStorage.setItem('visbug-locale', 'en') } catch (_) {}
    })
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (en)')
    await loadBundleAndAttach(page)

    const p1 = path.join(OUT_DIR, 'toolbar-overview.png')
    await page.screenshot({ path: p1 })
    shots.push(p1)
    console.log('captured', p1)

    await makeSampleEdits(page)
    await page.evaluate(() => window.__vb.export())
    await new Promise(res => setTimeout(res, 400))

    const p2 = path.join(OUT_DIR, 'export-dialog.png')
    await page.screenshot({ path: p2, clip: { x: 350, y: 185, width: 580, height: 425 } })
    shots.push(p2)
    console.log('captured', p2)

    await page.close()
  }

  // ---------- Traditional Chinese: export dialog ----------
  {
    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 })
    await page.evaluateOnNewDocument(() => {
      try { localStorage.setItem('visbug-locale', 'zh-TW') } catch (_) {}
    })
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (zh)')
    await loadBundleAndAttach(page)

    await makeSampleEdits(page)
    await page.evaluate(() => window.__vb.export())
    await new Promise(res => setTimeout(res, 400))

    const langCheck = await page.evaluate(() => {
      const dialog = window.__vb.$shadow.querySelector('dialog')
      return dialog.querySelector('h3').textContent
    })
    console.log('zh dialog title check:', langCheck)

    const p3 = path.join(OUT_DIR, 'export-dialog-zh.png')
    await page.screenshot({ path: p3, clip: { x: 350, y: 185, width: 580, height: 425 } })
    shots.push(p3)
    console.log('captured', p3)

    await page.close()
  }

  await browser.close()
  clearTimeout(hardWatchdog)
  console.log('DONE', JSON.stringify(shots))
  process.exit(0)
})().catch(e => {
  console.error('SCRIPT CRASHED:', e.message)
  console.error(e.stack)
  process.exit(2)
})
