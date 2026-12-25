// UI audit: every tool, empty and with demo files, at 5 widths, light and dark. Checks sideways
// scrolling, off-screen and overflowing text, tap targets under 24px on phones, axe-core and
// console errors. Run after `npm run build`, from the repo root:
//   npm run audit:ui [-- --shots] [tool-path ...]   (e.g. `-- merge ocr`, `home`, `no-such-page`)
// AUDIT_URL=https://mnsrio.github.io/pdfile runs it against the live site. Full run: ~25 minutes.
// Report and screenshots (--shots) go to AUDIT_OUT (default: a temp folder, printed at the end).
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { demoFiles } from './demo-assets.mjs'

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const OUT = process.env.AUDIT_OUT ?? mkdtempSync(join(tmpdir(), 'pdfile-audit-'))
mkdirSync(OUT, { recursive: true })
const PORT = 4185
const BASE = process.env.AUDIT_URL ?? `http://localhost:${PORT}/pdfile`
const f = await demoFiles(mkdtempSync(join(tmpdir(), 'audit-')))
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const SHOTS = process.argv.includes('--shots')

const reg = readFileSync('src/tools/registry.ts', 'utf8')
const paths = [...reg.matchAll(/path: '([\w-]+)'/g)].map((m) => m[1])
const filesFor = {
  merge: [f.report, f.reportV2], 'alternate-mix': [f.report, f.reportV2], compare: [f.report, f.reportV2],
  ocr: [f.scanned], flatten: [f.form], forms: [f.form], 'image-to-pdf': [f.landscape, f.sunset], scan: [f.scanPhoto],
  'file-to-pdf': [f.docx, f.xlsx, f.markdown], 'text-to-pdf': [f.markdown], 'html-to-pdf': [f.html], 'word-to-pdf': [f.docx], 'excel-to-pdf': [f.xlsx],
  'powerpoint-to-pdf': [f.pptx], 'epub-to-pdf': [f.epub], 'create-pdf': null, workflow: [f.report, f.reportV2],
}
const WIDTHS = [[360, 740], [390, 844], [768, 1024], [1280, 800], [1920, 1080]]

let server
if (!process.env.AUDIT_URL) {
  server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' })
  await new Promise((res) => server.stdout.on('data', (d) => d.toString().includes(String(PORT)) && res()))
}

/** Layout problems in the current page. */
const measure = () => {
  const vw = document.documentElement.clientWidth
  const out = []
  if (document.documentElement.scrollWidth > vw + 1) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${vw}`)
  const desc = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.getAttribute('aria-label') ? `[${e.getAttribute('aria-label')}]` : ''} "${(e.innerText || e.value || '').trim().slice(0, 40)}"`
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect()
    if (r.width <= 1 || r.height <= 1 || e.closest('.sr-only')) continue
    const cs = getComputedStyle(e)
    if (cs.visibility === 'hidden' || cs.position === 'fixed') continue
    if (r.right > vw + 1 && !e.closest('[data-allow-overflow], .overflow-x-auto, .overflow-auto, .overflow-hidden')) out.push(`off-screen right (${Math.round(r.right)}>${vw}): ${desc(e)}`)
    // Text that does not fit its box (clipped or spilling), ignoring scroll containers and inputs.
    const leaf = e.children.length === 0 && (e.innerText || '').trim()
    if (leaf && e.scrollWidth > e.clientWidth + 2 && !['auto', 'scroll'].includes(cs.overflowX) && cs.textOverflow !== 'ellipsis') out.push(`text overflows box (${e.scrollWidth}>${e.clientWidth}): ${desc(e)}`)
    if (vw < 600 && e.matches('button, a, input[type=checkbox], input[type=radio], select, [role=button], [role=radio]') && cs.display !== 'none') {
      const t = e.closest('label') ?? e
      const tr = t.getBoundingClientRect()
      if ((tr.width < 24 || tr.height < 24) && !e.matches('.sr-only') && r.width > 2) out.push(`small tap target ${Math.round(tr.width)}×${Math.round(tr.height)}: ${desc(e)}`)
    }
  }
  return [...new Set(out)]
}

const browser = await chromium.launch()
const report = {}
const add = (key, items) => { if (items.length) report[key] = items }
try {
  for (const dark of [false, true]) {
    for (const [w, h] of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: w < 800, bypassCSP: true })
      await ctx.addInitScript((d) => { localStorage.setItem('lang', 'en'); localStorage.setItem('theme', d ? 'dark' : 'light') }, dark)
      const page = await ctx.newPage()
      page.setDefaultTimeout(20000)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      for (const path of ['', ...paths, 'no-such-page'].filter((p) => !only.length || only.includes(p || 'home'))) {
        const key = `${path || 'home'} @${w}${dark ? ' dark' : ''}`
        try {
          await page.goto(`${BASE}/${path}`, { waitUntil: 'networkidle' })
          const problems = await page.evaluate(measure)
          const files = path in filesFor ? filesFor[path] : [f.report]
          if (path && path !== 'no-such-page' && files) {
            await page.locator('input[type=file]').first().setInputFiles(files)
            await page.locator('aside').first().waitFor({ timeout: 30000 }).catch(() => {})
            await page.waitForTimeout(1500)
            problems.push(...(await page.evaluate(measure)).map((p) => `[loaded] ${p}`))
          }
          // Accessibility (only once per width, light mode; dark mode for colour contrast).
          if (w === 390 || w === 1280) {
            await page.addScriptTag({ content: AXE })
            const ax = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
              .map((v) => `axe ${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`))
            problems.push(...ax)
          }
          if (SHOTS) await page.screenshot({ path: join(OUT, `${(path || 'home')}-${w}${dark ? '-dark' : ''}.png`), fullPage: true })
          problems.push(...errors.splice(0).map((e) => `console: ${e.slice(0, 160)}`))
          add(key, [...new Set(problems)])
        } catch (e) {
          add(key, [`AUDIT ERROR ${e.message.split('\n')[0]}`])
        }
      }
      await ctx.close()
    }
  }
} finally {
  await browser.close()
  server?.kill()
}
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1))
const all = Object.values(report).flat()
console.log(`${Object.keys(report).length} page/width combos with findings, ${all.length} findings`)
// Group identical findings to see patterns.
const counts = {}
for (const [k, items] of Object.entries(report)) for (const i of items) (counts[i] ??= []).push(k)
for (const [i, ks] of Object.entries(counts).sort((a, b) => b[1].length - a[1].length)) console.log(`${ks.length}× ${i}   e.g. ${ks.slice(0, 3).join(', ')}`)
console.log(`report: ${join(OUT, 'report.json')}`)
process.exitCode = all.length ? 1 : 0
