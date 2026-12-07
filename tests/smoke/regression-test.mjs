// Regression tests for three specific export.js/i18n.js fixes: escapeHtml (selector
// text is HTML-escaped before hitting the export summary's innerHTML), fenceFor
// (AI-prompt code fences grow past any backtick run already in the content), and
// the i18n unknown-locale fallback (falls back to 'en', not 'zh-TW', with
// localStorage still taking priority over navigator.language). Run:
// node tests/smoke/regression-test.mjs, or `npm run test:smoke` (also runs
// smoke-test.mjs first).
//
// Notes on payload/trigger choices (each cost a debugging round, kept here so the
// next person doesn't re-derive them):
//   - The escapeHtml payload must have NO whitespace: css-selector-generator's
//     INVALID_ID_RE rejects ids containing whitespace for the id-selector
//     strategy and silently falls back to a safe tag/nth-child selector, so a
//     payload like `<img src=x onerror=...>` never reaches change.selector at
//     all. Used the well-known no-space single-attribute form
//     `x"><svg/onload=...>` instead (two-attribute forms like
//     `<img/src=x/onerror=...>` are ambiguous per the HTML tokenizer's
//     "attribute value (unquoted) state" and may not actually split into two
//     attributes).
//   - `.innerHTML` read back out is the browser's own re-serialization of the
//     live DOM, and the standard fragment-serialization algorithm for Text
//     nodes only re-escapes &, < and > (not "), so compare against that
//     roundtrip form, not escapeHtml's own replace list, or quotes cause a
//     false failure.
//   - recordDelete (not recordDuplicate) is the trigger for outerHTML-bearing
//     changes: `backspace,del,delete` needs no modifier key, unlike
//     `metaKey+d` for duplicate.
//   - A scripted `new KeyboardEvent('keydown', {keyCode: 46})` does NOT
//     reliably carry a working keyCode in Chromium (non-standard ctor field —
//     first attempt silently no-op'd). page.keyboard.press('Backspace') drives
//     real CDP Input.dispatchKeyEvent, which sets keyCode/which correctly.
//   - selector_options.includeTag=true means selectors come back tag-prefixed
//     (e.g. "div#my-id"), not a bare "#my-id" — match with .includes(), not ===.
//   - This machine's Chromium defaults navigator.language to zh-TW (OS locale),
//     not en-US — the i18n cases below force locale explicitly on every side.

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')

const URL = `file://${path.join(__dirname, 'smoke-test.html')}`
const BUNDLE_PATH = path.join(REPO_ROOT, 'app/bundle.min.js')

const results = []
const record = (name, pass, evidence) => {
  results.push({ name, pass, evidence })
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name} :: ${evidence}`)
}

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
}

;(async () => {
  const hardWatchdog = setTimeout(() => {
    console.log('HARD WATCHDOG TIMEOUT (90s) — script stuck, forcing exit')
    process.exit(3)
  }, 90000)

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--allow-file-access-from-files', '--no-sandbox', '--disable-setuid-sandbox'],
  })

  // ================= Case 1: escapeHtml — selector-borne HTML injection =================
  {
    const page = await browser.newPage()
    page.on('console', () => {})
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case1)')
    await loadBundleAndAttach(page)

    const r = await page.evaluate(() => {
      const vb = window.__vb
      const payloadId = 'x"><svg/onload=window.__pwned=1>'
      const el = document.createElement('div')
      el.id = payloadId
      document.body.appendChild(el)

      vb.selectorEngine.select(el)
      el.style.color = 'blue'
      vb.selectorEngine.unselect_all()

      vb.export()
      const dialog = vb.$shadow.querySelector('dialog')
      const summaryEl = dialog.querySelector('[data-export-summary]')

      const parsed = JSON.parse(vb.exportSession('json'))
      const ourChange = parsed.changes.find(c => (c.selector || '').includes('onload'))

      return {
        payloadId,
        selectorFromJson: ourChange ? ourChange.selector : null,
        selectorContainsRawPayload: ourChange ? ourChange.selector.includes('svg') && ourChange.selector.includes('onload') : false,
        svgOrImgElementCreated: !!summaryEl.querySelector('svg, img'),
        pwned: window.__pwned,
        summaryTextContent: summaryEl.textContent,
        summaryInnerHTML: summaryEl.innerHTML,
      }
    })

    const mirrorRoundtrippedEscape = value => String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
    const expectedEscaped = r.selectorFromJson ? mirrorRoundtrippedEscape(r.selectorFromJson) : null

    record(
      '1. escapeHtml: selector-generator produced a selector containing the raw payload',
      r.selectorContainsRawPayload,
      `selector=${JSON.stringify(r.selectorFromJson)}`
    )
    record(
      '1. escapeHtml: no real <svg>/<img> element created in summary panel',
      r.svgOrImgElementCreated === false,
      `svgOrImgElementCreated=${r.svgOrImgElementCreated}`
    )
    record(
      '1. escapeHtml: onload handler never executed (window.__pwned stays undefined)',
      r.pwned === undefined,
      `window.__pwned=${r.pwned}`
    )
    record(
      '1. escapeHtml: innerHTML contains the properly-escaped selector verbatim (proves escapeHtml ran)',
      !!expectedEscaped && r.summaryInnerHTML.includes(expectedEscaped),
      `expectedEscaped=${JSON.stringify(expectedEscaped)}`
    )
    record(
      '1. escapeHtml: .textContent still exposes the original unescaped selector (nothing dropped/filtered)',
      !!r.selectorFromJson && r.summaryTextContent.includes(r.selectorFromJson),
      `selectorFromJson=${JSON.stringify(r.selectorFromJson)} textContentIncludes=${r.selectorFromJson ? r.summaryTextContent.includes(r.selectorFromJson) : 'n/a'}`
    )

    await page.close()
  }

  // ================= Case 2: fenceFor — dynamic backtick fence length =================
  {
    const page = await browser.newPage()
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case2)')
    await loadBundleAndAttach(page)

    const selectElement = (id, text) => page.evaluate((id, text) => {
      const vb = window.__vb
      const el = document.createElement('div')
      el.id = id
      el.textContent = text
      document.body.appendChild(el)
      vb.selectorEngine.select(el)
    }, id, text)

    await selectElement('fence-test-backtick', 'code sample:\n```\nfoo\n```\ndone')
    await page.keyboard.press('Backspace')
    await new Promise(res => setTimeout(res, 100))

    await selectElement('fence-test-plain', 'just plain text, no fences here')
    await page.keyboard.press('Backspace')
    await new Promise(res => setTimeout(res, 100))

    const r = await page.evaluate(() => {
      const vb = window.__vb
      const parsed = JSON.parse(vb.exportSession('json'))
      // selector_options.includeTag=true means selectors come back tag-prefixed,
      // e.g. "div#fence-test-backtick", not a bare "#fence-test-backtick".
      const backtickChange = parsed.changes.find(c => (c.selector || '').includes('fence-test-backtick'))
      const plainChange = parsed.changes.find(c => (c.selector || '').includes('fence-test-plain'))

      const aiText = vb.exportSession('ai')

      const analyzeFence = outerHTML => {
        if (!outerHTML) return { found: false }
        const idx = aiText.indexOf(outerHTML)
        if (idx === -1) return { found: false, outerHTML }
        const before = aiText.slice(Math.max(0, idx - 30), idx)
        const after = aiText.slice(idx + outerHTML.length, idx + outerHTML.length + 30)
        const openFenceMatch = before.match(/(`{3,})html\s*$/)
        const closeFenceMatch = after.match(/^\s*(`{3,})/)
        return {
          found: true,
          openFence: openFenceMatch ? openFenceMatch[1] : null,
          closeFence: closeFenceMatch ? closeFenceMatch[1] : null,
          contentPreserved: aiText.slice(idx, idx + outerHTML.length) === outerHTML,
        }
      }

      return {
        backtickChangeFound: !!backtickChange,
        plainChangeFound: !!plainChange,
        backtickOuterHTML: backtickChange ? backtickChange.before.outerHTML : null,
        plainOuterHTML: plainChange ? plainChange.before.outerHTML : null,
        backtickFence: backtickChange ? analyzeFence(backtickChange.before.outerHTML) : null,
        plainFence: plainChange ? analyzeFence(plainChange.before.outerHTML) : null,
      }
    })

    record(
      '2. fenceFor: delete-type changes recorded for both test elements',
      r.backtickChangeFound && r.plainChangeFound,
      `backtickChangeFound=${r.backtickChangeFound} plainChangeFound=${r.plainChangeFound}`
    )
    record(
      '2. fenceFor: content containing ``` gets a >=4-backtick fence, open/close paired, content untouched',
      !!r.backtickFence && r.backtickFence.found
        && r.backtickFence.openFence && r.backtickFence.openFence.length >= 4
        && r.backtickFence.openFence === r.backtickFence.closeFence
        && r.backtickFence.contentPreserved,
      `openFence=${r.backtickFence && r.backtickFence.openFence} closeFence=${r.backtickFence && r.backtickFence.closeFence} contentPreserved=${r.backtickFence && r.backtickFence.contentPreserved} outerHTML=${JSON.stringify(r.backtickOuterHTML)}`
    )
    record(
      '2. fenceFor: plain content (no backticks) still gets exactly a 3-backtick fence',
      !!r.plainFence && r.plainFence.found
        && r.plainFence.openFence === '```' && r.plainFence.closeFence === '```',
      `openFence=${r.plainFence && r.plainFence.openFence} closeFence=${r.plainFence && r.plainFence.closeFence} outerHTML=${JSON.stringify(r.plainOuterHTML)}`
    )

    await page.close()
  }

  // ================= Case 3: i18n fallback — unknown locale -> 'en', with correct priority =================
  const checkLocale = async page => page.evaluate(() => {
    const vb = window.__vb
    const guidesLi = vb.$shadow.querySelector('li[data-tool="guides"]')
    return {
      guidesDesc: guidesLi ? guidesLi.getAttribute('aria-description') : null,
      storedLocale: (() => { try { return localStorage.getItem('visbug-locale') } catch (_) { return null } })(),
      navigatorLanguage: navigator.language,
    }
  })

  // 3a. unknown language (fr-FR), no localStorage -> should fall back to 'en' (was 'zh-TW' pre-fix)
  {
    const page = await browser.newPage()
    await page.evaluateOnNewDocument(() => {
      try { localStorage.clear() } catch (_) {}
      Object.defineProperty(navigator, 'language', { get: () => 'fr-FR' })
    })
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case3a)')
    await loadBundleAndAttach(page)
    const r = await checkLocale(page)
    record(
      '3a. i18n fallback: unknown locale (fr-FR) + no localStorage -> English',
      r.guidesDesc === 'Verify alignment & measure distances',
      `navigator.language=${r.navigatorLanguage} storedLocale=${r.storedLocale} guidesDesc="${r.guidesDesc}"`
    )
    await page.close()
  }

  // 3b. control: zh-HK (starts with 'zh') -> should still map to zh-TW (unchanged pre-existing behavior)
  {
    const page = await browser.newPage()
    await page.evaluateOnNewDocument(() => {
      try { localStorage.clear() } catch (_) {}
      Object.defineProperty(navigator, 'language', { get: () => 'zh-HK' })
    })
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case3b)')
    await loadBundleAndAttach(page)
    const r = await checkLocale(page)
    record(
      '3b. control: zh-HK (no localStorage) -> zh-TW (still works)',
      r.guidesDesc === '驗證對齊與測量距離',
      `navigator.language=${r.navigatorLanguage} storedLocale=${r.storedLocale} guidesDesc="${r.guidesDesc}"`
    )
    await page.close()
  }

  // 3c. localStorage priority: stored zh-TW should win over navigator.language=fr-FR
  {
    const page = await browser.newPage()
    await page.evaluateOnNewDocument(() => {
      try { localStorage.setItem('visbug-locale', 'zh-TW') } catch (_) {}
      Object.defineProperty(navigator, 'language', { get: () => 'fr-FR' })
    })
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case3c)')
    await loadBundleAndAttach(page)
    const r = await checkLocale(page)
    record(
      '3c. localStorage priority: stored zh-TW beats navigator.language=fr-FR',
      r.guidesDesc === '驗證對齊與測量距離' && r.storedLocale === 'zh-TW',
      `navigator.language=${r.navigatorLanguage} storedLocale=${r.storedLocale} guidesDesc="${r.guidesDesc}"`
    )
    await page.close()
  }

  // ---------- Case 4: hold-to-preview restores true original baseline across multiple edits ----------
  {
    const page = await browser.newPage()
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case4)')
    await loadBundleAndAttach(page)
    const r = await page.evaluate(() => {
      const vb = window.__vb
      const el = document.createElement('div')
      el.id = 'preview-multi-edit'
      el.textContent = 'Original sample'
      document.body.appendChild(el)
      const origStyle = el.getAttribute('style') || ''

      // Edit 1 (committed)
      vb.selectorEngine.select(el)
      el.style.fontSize = '28px'
      vb.selectorEngine.unselect_all()

      // Edit 2 (committed on same element)
      vb.selectorEngine.select(el)
      el.style.fontSize = '42px'
      el.style.color = 'rgb(255, 0, 0)'
      vb.selectorEngine.unselect_all()

      // Edit 3 (pending while still selected)
      vb.selectorEngine.select(el)
      el.style.backgroundColor = 'rgb(0, 0, 255)'

      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Backquote', key: '`', bubbles: true, cancelable: true }))
      const duringPreview = {
        style: el.getAttribute('style') || '',
        fontSize: el.style.fontSize,
        color: el.style.color,
        bg: el.style.backgroundColor,
      }
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Backquote', key: '`', bubbles: true, cancelable: true }))
      const afterRelease = {
        fontSize: el.style.fontSize,
        color: el.style.color,
        bg: el.style.backgroundColor,
      }
      return { origStyle, duringPreview, afterRelease }
    })
    record(
      '4a. hold-to-preview: restores true original across 2 committed + 1 pending edits',
      r.duringPreview.style === r.origStyle && r.duringPreview.fontSize === '' && r.duringPreview.color === '' && r.duringPreview.bg === '',
      JSON.stringify(r.duringPreview)
    )
    record(
      '4b. hold-to-preview: releasing Backquote restores latest pending edit intact',
      r.afterRelease.fontSize === '42px' && r.afterRelease.color === 'rgb(255, 0, 0)' && r.afterRelease.bg === 'rgb(0, 0, 255)',
      JSON.stringify(r.afterRelease)
    )
    await page.close()
  }

  // ---------- Case 5: language switch shows visible badge + instant toast feedback ----------
  {
    const page = await browser.newPage()
    await page.evaluateOnNewDocument(() => {
      try { localStorage.setItem('visbug-locale', 'zh-TW') } catch (_) {}
    })
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case5)')
    await loadBundleAndAttach(page)
    const r = await page.evaluate(async () => {
      const vb = window.__vb
      const getBadge = () => {
        const el = vb.$shadow.querySelector('[data-tool="language"] [data-lang-badge]')
        return el ? el.textContent.trim() : null
      }
      const beforeBadge = getBadge()
      vb.$shadow.querySelector('[data-tool="language"]').click()
      const afterEnBadge = getBadge()
      const toastEn = vb.$shadow.querySelector('[data-showtoai-toast]')
      const toastEnText = toastEn ? toastEn.textContent.trim() : null
      const toastEnOpacity = toastEn ? toastEn.style.opacity : null

      await new Promise(res => setTimeout(res, 100))
      vb.$shadow.querySelector('[data-tool="language"]').click()
      const afterZhBadge = getBadge()
      const toastZh = vb.$shadow.querySelector('[data-showtoai-toast]')
      const toastZhText = toastZh ? toastZh.textContent.trim() : null
      return { beforeBadge, afterEnBadge, toastEnText, toastEnOpacity, afterZhBadge, toastZhText }
    })
    record(
      '5a. language switch: badge toggles 中 -> EN -> 中 with instant toast feedback',
      r.beforeBadge === '中' && r.afterEnBadge === 'EN' && r.afterZhBadge === '中' &&
      r.toastEnOpacity === '1' && r.toastEnText.includes('English') && r.toastZhText.includes('繁體中文'),
      JSON.stringify(r)
    )
    await page.close()
  }

  // ---------- Case 6: UX-pass critical fixes (#1 text in AI prompt, #2 single Delete, #3 Esc exits text edit + Backquote works, #4 reopen keeps changes, #5 laptop 1280x600 toolbar fits, #6 Shift+Rotate 15deg) ----------
  {
    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 600 })
    await withTimeout(page.goto(URL, { waitUntil: 'load' }), 15000, 'goto (case6)')
    await loadBundleAndAttach(page)

    // #5 Laptop 1280x600 toolbar reachability
    const fit = await page.evaluate(() => {
      const vb = window.__vb
      const allBtns = Array.from(vb.$shadow.querySelectorAll('ol li'))
      const bottoms = allBtns.map(el => Math.round(el.getBoundingClientRect().bottom))
      return { count: allBtns.length, maxBottom: Math.max(...bottoms), vh: window.innerHeight }
    })
    record(
      '6a. laptop 1280x600: all 20 toolbar + color buttons stay within viewport',
      fit.count === 20 && fit.maxBottom <= fit.vh,
      JSON.stringify(fit)
    )

    // #1 + #3 Text edit -> Esc exits edit -> Backquote works -> AI Prompt includes before/after text
    await page.evaluate(() => {
      const h = document.createElement('h3')
      h.id = 'ux-title'
      h.textContent = '經典拿鐵'
      document.body.appendChild(h)
      window.__vb.toolSelected('text')
      window.__vb.selectorEngine.select(h)
      h.textContent = '焦糖拿鐵'
    })
    await page.keyboard.press('Escape')
    const textCheck = await page.evaluate(() => {
      const h = document.getElementById('ux-title')
      const stillEditable = h.hasAttribute('contenteditable') || h.hasAttribute('data-showtoai-editing')
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Backquote', key: '`', bubbles: true, cancelable: true }))
      const previewText = h.textContent
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Backquote', key: '`', bubbles: true, cancelable: true }))
      const afterReleaseText = h.textContent
      const prompt = window.__vb.exportSession('ai-prompt')
      return {
        stillEditable,
        previewText,
        afterReleaseText,
        hasBefore: prompt.includes('經典拿鐵'),
        hasAfter: prompt.includes('焦糖拿鐵'),
      }
    })
    record(
      '6b. text edit + Esc + Backquote + AI Prompt includes before/after text',
      !textCheck.stillEditable && textCheck.previewText === '經典拿鐵' && textCheck.afterReleaseText === '焦糖拿鐵' && textCheck.hasBefore && textCheck.hasAfter,
      JSON.stringify(textCheck)
    )

    // #2 Delete once removes only 1 element (not 2)
    await page.evaluate(() => {
      const box = document.createElement('div')
      box.id = 'del-box'
      box.innerHTML = '<p id="del-1">first</p><p id="del-2">second</p>'
      document.body.appendChild(box)
      window.__vb.toolSelected('guides')
      window.__vb.selectorEngine.unselect_all()
      window.__vb.selectorEngine.select(document.getElementById('del-1'))
    })
    await page.keyboard.press('Delete')
    const delCheck = await page.evaluate(() => ({
      del1Exists: !!document.getElementById('del-1'),
      del2Exists: !!document.getElementById('del-2'),
    }))
    record(
      '6c. Delete key once removes exactly 1 element (sibling preserved)',
      !delCheck.del1Exists && delCheck.del2Exists,
      JSON.stringify(delCheck)
    )

    // #6 Shift + ArrowRight rotates by 15deg
    await page.evaluate(() => {
      const box = document.createElement('div')
      box.id = 'rot-box'
      box.textContent = 'rot'
      document.body.appendChild(box)
      window.__vb.toolSelected('rotate')
      window.__vb.selectorEngine.unselect_all()
      window.__vb.selectorEngine.select(box)
    })
    await page.keyboard.down('Shift')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.up('Shift')
    const rotTransform = await page.evaluate(() => document.getElementById('rot-box').style.transform)
    record(
      '6d. Rotate tool: Shift+ArrowRight rotates 15deg',
      rotTransform === 'rotate(15deg)',
      `transform=${rotTransform}`
    )

    // #4 Close and reopen toolbar preserves recorded changes on same page
    const reopenCheck = await page.evaluate(async () => {
      const beforeCount = window.__vb.exportFeature.summary().changeCount
      window.__vb.remove()
      const vb2 = document.createElement('vis-bug')
      document.body.appendChild(vb2)
      window.__vb = vb2
      await new Promise(r => setTimeout(r, 150))
      const afterCount = vb2.exportFeature.summary().changeCount
      return { beforeCount, afterCount }
    })
    record(
      '6e. toolbar close/reopen keeps recorded page session changes',
      reopenCheck.beforeCount >= 2 && reopenCheck.afterCount === reopenCheck.beforeCount,
      JSON.stringify(reopenCheck)
    )

    await page.close()
  }

  await browser.close()
  clearTimeout(hardWatchdog)

  console.log('\n=== REGRESSION SUMMARY ===')
  results.forEach(r => console.log(`${r.pass ? 'PASS' : 'FAIL'} | ${r.name} | ${r.evidence}`))

  const anyFail = results.some(r => !r.pass)
  process.exit(anyFail ? 1 : 0)
})().catch(e => {
  console.error('SCRIPT CRASHED:', e.message)
  console.error(e.stack)
  process.exit(2)
})
