// README screenshots and GIFs from the production build (`npm run build` first).
// Usage: node scripts/screenshots.mjs [tool-path ...]   → docs/images/*.webp; gif:<name> → public/howto/*.gif (also shown on the site)
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { PDFDocument, rgb } from 'pdf-lib'
import { demoFiles } from './demo-assets.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4183
const BASE = `http://localhost:${PORT}/pdfile`
const OUT = 'docs/images'
const HOWTO = 'public/howto'
const tmp = mkdtempSync(join(tmpdir(), 'pdfile-shots-'))
mkdirSync(OUT, { recursive: true })
const only = process.argv.slice(2)
const HOWTOS = ['file-to-pdf', 'pdf-to-file', ...[...readFileSync('src/tools/registry.ts', 'utf8').matchAll(/path: '([\w-]+)'/g)].map((m) => m[1])]

const f = await demoFiles(tmp)
const VIEW = { width: 1280, height: 860 }

/** Waits until thumbnails and lazy work settle. */
async function settle(page, ms = 1200) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(ms)
}
const upload = (files) => async (page) => {
  await page.locator('input[type=file]').first().setInputFiles(files.map((x) => (typeof x === 'function' ? x() : x)))
  await page.locator('aside').first().waitFor({ timeout: 30000 })
}
/** Waits for the result screen and returns the downloaded bytes. */
async function finish(page) {
  await page.getByRole('heading', { name: 'Done!' }).waitFor({ timeout: 90000 })
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download$|ZIP/ }).first().click()])
  return readFileSync(await dl.path())
}
const click = (page, role, name) => page.getByRole(role, { name }).first().click()
const next = async (page, n) => { for (let i = 0; i < n; i++) await page.getByRole('button', { name: 'Next page' }).first().click() }
/** Drags across the shown page; coordinates are fractions of the page image. */
async function drag(page, x1, y1, x2, y2, steps = 8) {
  const img = page.locator('img[draggable=false]').first()
  await img.waitFor()
  await page.waitForTimeout(400)
  const b = await img.boundingBox()
  await page.mouse.move(b.x + x1 * b.width, b.y + y1 * b.height)
  await page.mouse.down()
  await page.mouse.move(b.x + x2 * b.width, b.y + y2 * b.height, { steps })
  await page.mouse.up()
}

/** English, with the how-tos off: they would show themselves inside their own recordings. */
function quiet(names) {
  localStorage.setItem('lang', 'en')
  localStorage.setItem('pdfile-howto-hidden', JSON.stringify(names))
}

// ---- GIF helpers ----
/** Runs in the page: draws a pointer that follows the mouse and a red ring on each press. */
function pointer() {
  const add = () => {
    const dot = document.createElement('div')
    dot.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;pointer-events:none;width:26px;height:26px;transform:translate(900px,620px)'
    dot.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1L9 21z" fill="#1c1f2a" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>'
    document.documentElement.append(dot)
    addEventListener('mousemove', (e) => { dot.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)` }, true)
    addEventListener('mousedown', (e) => {
      const ring = document.createElement('div')
      ring.style.cssText = `position:fixed;left:${e.clientX - 24}px;top:${e.clientY - 24}px;z-index:9998;pointer-events:none;width:48px;height:48px;border-radius:50%;border:4px solid #e5322d;background:#e5322d33`
      document.documentElement.append(ring)
      ring.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 600, easing: 'ease-out' }).onfinish = () => ring.remove()
    }, true)
  }
  if (document.documentElement) add()
  else addEventListener('DOMContentLoaded', add)
}
const at = new WeakMap()
/** Moves the pointer smoothly to the middle of an element. */
async function glide(page, target) {
  await target.scrollIntoViewIfNeeded()
  const b = await target.boundingBox()
  const to = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  const from = at.get(page) ?? { x: 900, y: 620 }
  for (let i = 1; i <= 16; i++) {
    const k = i / 16, e = k * k * (3 - 2 * k)
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e)
    await page.waitForTimeout(25)
  }
  at.set(page, to)
}
const press = async (page) => { await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up(); await page.waitForTimeout(250) }
const tap = async (page, target) => { await glide(page, target); await press(page) }
async function dragTo(page, from, to) {
  await glide(page, from)
  await page.mouse.down(); await page.waitForTimeout(150)
  await glide(page, to)
  await page.waitForTimeout(300); await page.mouse.up()
}
/** Clicks the big upload button and picks files. */
async function choose(page, files) {
  await glide(page, page.locator('main span.bg-primary').first())
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(page)])
  await chooser.setFiles(files)
  await page.locator('aside').first().waitFor()
}
const scroll = async (page, by) => { for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, by / 20); await page.waitForTimeout(40) } }
const done = (page) => page.getByRole('heading', { name: 'Done!' }).waitFor({ timeout: 90000 })

/** The report with a password, made with the Protect tool. */
async function protectedCopy(browser) {
  const ctx = await browser.newContext({ acceptDownloads: true })
  await ctx.addInitScript(() => localStorage.setItem('lang', 'en'))
  const page = await ctx.newPage()
  await page.goto(`${BASE}/protect`)
  await upload([f.report])(page)
  await page.getByLabel('Password', { exact: true }).fill('northwind-2026')
  await page.getByLabel('Repeat password').fill('northwind-2026')
  await page.locator('aside').getByRole('button', { name: 'Protect PDF' }).click()
  const bytes = await finish(page)
  await ctx.close()
  return bytes
}

/** A browser window in the site's red and blush tones, 960x660, with a see-through 896x560 screen at 32,68. */
async function gifFrame(browser) {
  const page = await browser.newPage({ viewport: { width: 960, height: 660 } })
  await page.setContent(`<body style="margin:0;background:transparent"><svg width="960" height="660" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdeceb"/><stop offset="1" stop-color="#f6b3ae"/></linearGradient></defs>
    <path fill="url(#g)" fill-rule="evenodd" d="M0 0H960V660H0Z M32 68V616a12 12 0 0 0 12 12H916a12 12 0 0 0 12-12V68Z"/>
    <path fill="#e5322d" d="M32 68V44a12 12 0 0 1 12-12H916a12 12 0 0 1 12 12V68Z"/>
    <circle cx="54" cy="50" r="5.5" fill="#fff"/><circle cx="73" cy="50" r="5.5" fill="#fff" opacity=".7"/><circle cx="92" cy="50" r="5.5" fill="#fff" opacity=".4"/>
    <rect x="300" y="39" width="360" height="22" rx="11" fill="#fff" opacity=".2"/>
    <text x="480" y="54.5" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#fff">mnsrio.github.io/pdfile</text>
  </svg></body>`)
  const file = join(tmp, 'frame.png')
  await page.screenshot({ path: file, omitBackground: true })
  await page.close()
  return file
}

// [path, setup, { gif }] — setup leaves the page in the state worth showing.
const SHOTS = [
  // Create & convert to PDF
  ['text-to-pdf', upload([f.markdown]), { output: 'Convert to PDF' }],
  ['html-to-pdf', upload([f.html]), { output: 'Convert to PDF' }],
  ['word-to-pdf', upload([f.docx]), { output: 'Convert to PDF' }],
  ['excel-to-pdf', upload([f.xlsx]), { output: 'Convert to PDF' }],
  ['powerpoint-to-pdf', upload([f.pptx]), { output: 'Convert to PDF', outPage: 2 }],
  ['epub-to-pdf', upload([f.epub]), { output: 'Convert to PDF' }],
  // Convert from PDF
  ['pdf-to-word', upload([f.report])],
  ['pdf-to-excel', upload([f.report])],
  ['pdf-to-powerpoint', upload([f.report])],
  ['pdf-to-html', upload([f.report])],
  ['pdf-to-epub', upload([f.report])],
  ['pdf-to-csv', upload([f.report])],
  ['pdf-to-text', upload([f.report])],
]

const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' })
await new Promise((res, rej) => {
  server.stdout.on('data', (d) => d.toString().includes(String(PORT)) && res())
  server.on('exit', (c) => rej(new Error(`preview exited ${c}`)))
})

/** PNG → WebP (smaller in the repo; GitHub renders it). */
const toWebp = (png, webp) => execFileSync('python3', ['-c', `from PIL import Image; Image.open('${png}').save('${webp}', quality=82, method=6)`])

const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } })
const failed = []
try {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, colorScheme: 'light', acceptDownloads: true })
  await ctx.addInitScript(quiet, HOWTOS)
  const page = await ctx.newPage()
  page.setDefaultTimeout(30000)

  const run = only.length ? SHOTS.filter(([p]) => only.includes(p) || only.includes('home')) : SHOTS
  if (!only.length || only.includes('home')) {
    await page.goto(`${BASE}/`)
    await settle(page, 500)
    await page.screenshot({ path: join(tmp, 'home.png') })
    toWebp(join(tmp, 'home.png'), join(OUT, 'home.webp'))
  }
  for (const [path, setup, opts = {}] of run) {
    try {
      await page.goto(`${BASE}/${path}`)
      await setup(page)
      await settle(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      // Crop to the tool (header, workspace, options), not the empty page under it.
      const bottom = await page.evaluate(() => {
        const els = [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().height > 0)
        return Math.max(...els.map((e) => e.getBoundingClientRect().bottom + window.scrollY))
      })
      const height = Math.min(Math.max(Math.ceil(bottom) + 32, 480), 1400)
      const png = join(tmp, `${path}.png`)
      await page.screenshot({ path: png, fullPage: true, clip: { x: 0, y: 0, width: VIEW.width, height } })
      if (opts.output) {
        // Show the real result next to the tool: first page of the PDF it made.
        await click(page, 'button', opts.output)
        const pdf = join(tmp, `${path}-out.pdf`)
        writeFileSync(pdf, await finish(page))
        const H = Math.max(height * 2, 1500) // output page: big enough to read
        execFileSync('pdftoppm', ['-png', '-f', String(opts.outPage ?? 1), '-l', String(opts.outPage ?? 1), '-singlefile', '-scale-to', String(H - 120), pdf, join(tmp, `${path}-out`)])
        execFileSync('convert', ['(', png, '-background', '#fcfbfb', '-gravity', 'north', '-extent', `x${H}`, ')',
          '(', `${join(tmp, `${path}-out`)}.png`, '-bordercolor', '#d4d4d8', '-border', '2', '-background', '#f4f4f5', '-gravity', 'center', '-extent', `x${H}`, '-bordercolor', '#f4f4f5', '-border', '60x0', ')',
          '+append', png])
      }
      toWebp(png, join(OUT, `${path}.webp`))
      console.log(`✓ ${path}`)
    } catch (e) {
      failed.push(path)
      console.log(`✗ ${path}: ${e.message.split('\n').slice(0, 4).join(' ')}`)
    }
  }

  // GIFs: short recorded walkthroughs with a visible pointer, framed in the site's own colours.
  const FRAME = await gifFrame(browser)
  const file = (name, buffer) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(buffer) })
  f.locked = file('annual-report-protected.pdf', await protectedCopy(browser))
  const doc = await PDFDocument.load(f.report.buffer)
  // The end of the file, with the table of its objects, is cut off.
  const plain = Buffer.from(await doc.save({ useObjectStreams: false }))
  const broken = file('damaged-report.pdf', plain.subarray(0, plain.lastIndexOf('xref\n0 ')))
  // The e-mail and the bank account on the contacts page, only hidden under black boxes.
  for (const y of [660, 600]) doc.getPage(5).drawRectangle({ x: 214, y: y - 5, width: 200, height: 18, color: rgb(0, 0, 0) })
  const covered = file('badly-redacted.pdf', await doc.save())
  const paper = await PDFDocument.create()
  const sheet = paper.addPage([595, 420])
  sheet.drawText('Workshop registration', { x: 50, y: 350, size: 24 })
  sheet.drawText('Full name', { x: 50, y: 285, size: 13 })
  sheet.drawText('Send me news', { x: 78, y: 225, size: 13 })
  const blank = file('registration.pdf', await paper.save())
  const open = async (p, path) => { await p.goto(`${BASE}/${path}`); await p.waitForTimeout(700) }
  /** Upload, a few clicks, the main button, done. */
  const flow = (path, files, button, steps = async () => {}) => [path, async (p) => {
    await open(p, path)
    await choose(p, typeof files === 'function' ? files() : files); await p.waitForTimeout(900)
    await steps(p)
    if (button) { await tap(p, p.locator('aside').getByRole('button', { name: button, exact: true })); await done(p) }
  }]
  const radio = (p, name) => tap(p, p.locator('label').filter({ has: p.getByRole('radio', { name }) }))
  const fill = async (p, label, text) => { await tap(p, p.getByLabel(label, { exact: true })); await p.keyboard.press('Control+A'); await p.keyboard.type(text, { delay: 90 }) }
  const wait = (p) => p.waitForTimeout(900)
  const simple = [
    flow('alternate-mix', [f.report, f.reportV2], 'Mix', async (p) => { await tap(p, p.getByRole('switch')); await wait(p) }),
    flow('split', [f.report], 'Split PDF', async (p) => { await fill(p, 'Ranges (each becomes a file)', '1-2, 3-6'); await wait(p) }),
    flow('crop', [f.report], 'Crop PDF', async (p) => { for (const side of ['Top', 'Bottom']) await fill(p, `${side} (mm)`, '25'); await wait(p) }),
    flow('pages-per-sheet', [f.report], 'Arrange on sheets', async (p) => { await radio(p, '4'); await wait(p) }),
    flow('image-to-pdf', [f.landscape, f.sunset, f.scanPhoto], 'Convert to PDF', async (p) => { await radio(p, 'Large'); await wait(p) }),
    ['scan', async (p) => {
      await open(p, 'scan')
      await glide(p, p.getByRole('button', { name: 'Take or choose photos' }))
      const [chooser] = await Promise.all([p.waitForEvent('filechooser'), press(p)])
      await chooser.setFiles([f.scanPhoto]); await p.locator('aside').waitFor(); await wait(p)
      await radio(p, 'Black & white'); await wait(p)
      await tap(p, p.getByRole('button', { name: 'Create PDF' })); await done(p)
    }],
    flow('pdf-to-image', [f.report], 'Convert to images', async (p) => { await radio(p, 'PNG'); await wait(p) }),
    flow('extract-images', [f.report], 'Extract images'),
    ['create-pdf', async (p) => {
      await open(p, 'create-pdf')
      await tap(p, p.getByRole('textbox', { name: 'Document text' }))
      await tap(p, p.getByRole('button', { name: 'Heading', exact: true }))
      await p.keyboard.type('Weekly update', { delay: 60 }); await p.keyboard.press('Enter')
      await tap(p, p.getByRole('button', { name: 'Normal text' }))
      await p.keyboard.type('We finished the new editor.', { delay: 40 }); await p.keyboard.press('Enter')
      await tap(p, p.getByRole('button', { name: 'Bulleted list' }))
      await p.keyboard.type('Release next Monday', { delay: 40 }); await p.waitForTimeout(500)
      await tap(p, p.getByRole('button', { name: 'Create PDF and download' })); await done(p)
    }],
    flow('pdf-to-pdfa', [f.report], 'Convert to PDF/A'),
    flow('forms', [f.form], 'Fill and download', async (p) => {
      await tap(p, p.getByLabel('email', { exact: true })); await p.keyboard.type('alex@example.com', { delay: 80 }); await wait(p)
    }),
    flow('create-form', [blank], 'Create form and download', async (p) => {
      await drag(p, 0.24, 0.27, 0.7, 0.345, 25); await p.waitForTimeout(500)
      await radio(p, 'Checkbox'); await drag(p, 0.082, 0.42, 0.116, 0.47, 25); await wait(p)
    }),
    flow('page-numbers', [f.report], 'Add page numbers', async (p) => { await tap(p, p.getByLabel('Format', { exact: true })); await p.keyboard.press('Escape'); await p.getByLabel('Format', { exact: true }).selectOption({ index: 3 }); await wait(p) }),
    flow('watermark', [f.report], 'Add watermark', async (p) => { await radio(p, 'Tiled'); await wait(p) }),
    flow('protect', [f.report], 'Protect PDF', async (p) => { for (const l of ['Password', 'Repeat password']) await fill(p, l, 'northwind-2026') }),
    flow('unlock', () => [f.locked], 'Remove password', async (p) => { await fill(p, 'Password', 'northwind-2026') }),
    flow('redaction-check', [covered], null, async (p) => {
      await p.getByText('Under a black box').first().waitFor(); await p.waitForTimeout(1800)
      await tap(p, p.getByRole('button', { name: 'Remove hidden text and download' })); await done(p)
    }),
    flow('privacy-check', [f.report], 'Clean and download', wait),
    flow('metadata', [f.report], 'Save', async (p) => { await fill(p, 'Author', 'Maria Lopez'); await wait(p) }),
    flow('size-analyzer', [f.scanned], null, wait),
    flow('ocr', [f.scanned], 'Run OCR', async (p) => { await wait(p) }),
    flow('repair', [broken], 'Repair'),
    flow('flatten', [f.form], 'Flatten'),
  ]
  const GIFS = [
    ['home', async (p) => {
      await open(p, '')
      await tap(p, p.getByRole('searchbox'))
      await p.keyboard.type('word', { delay: 160 }); await p.waitForTimeout(1200)
      await tap(p, p.getByRole('link', { name: /PDF to Word/ })); await p.waitForTimeout(700)
      await choose(p, [f.report]); await p.waitForTimeout(1200)
      await tap(p, p.getByRole('link', { name: 'Excel', exact: true })); await p.waitForTimeout(1200)
    }],
    ['merge', async (p) => {
      await open(p, 'merge')
      await choose(p, [f.docx, f.form, f.pptx, f.landscape]); await p.waitForTimeout(1200)
      await tap(p, p.getByText('Arrange pages', { exact: true })); await p.waitForTimeout(1200)
      const cards = p.locator('main li [role=group]')
      await dragTo(p, cards.last(), cards.nth(0)); await p.waitForTimeout(900)
      await glide(p, cards.nth(2)); await tap(p, cards.nth(2).getByRole('button', { name: 'Delete' })); await p.waitForTimeout(900)
      await tap(p, p.getByRole('button', { name: 'Merge into one PDF' }))
      await done(p)
    }],
    ['organize', async (p) => {
      await open(p, 'organize')
      await choose(p, [f.report]); await p.waitForTimeout(1000)
      const cards = p.locator('main li [role=group]')
      await dragTo(p, cards.nth(3), cards.nth(1)); await p.waitForTimeout(700)
      for (const n of [5, 6]) await tap(p, p.getByRole('checkbox', { name: `Page ${n}` }))
      await tap(p, p.getByRole('button', { name: 'Selected right' })); await p.waitForTimeout(700)
      await tap(p, p.getByRole('button', { name: 'Remove selected pages' })); await p.waitForTimeout(700)
      await tap(p, p.getByRole('button', { name: 'Apply changes' }))
      await done(p)
    }],
    ['file-to-pdf', async (p) => {
      await open(p, 'file-to-pdf')
      await choose(p, [f.docx, f.xlsx, f.pptx, f.markdown]); await p.waitForTimeout(1200)
      await tap(p, p.getByRole('button', { name: 'Convert to PDF' }))
      await done(p)
    }],
    ['pdf-to-file', async (p) => {
      await open(p, 'pdf-to-word')
      await choose(p, [f.report]); await p.waitForTimeout(800)
      for (const tab of ['Excel', 'EPUB', 'Text']) { await tap(p, p.getByRole('link', { name: tab, exact: true })); await p.waitForTimeout(900) }
      await tap(p, p.locator('aside').getByRole('button', { name: /Extract/ }))
      await done(p)
    }],
    ['edit', async (p) => {
      await open(p, 'edit')
      await choose(p, [f.report]); await p.waitForTimeout(600)
      await tap(p, p.getByRole('button', { name: 'Next page' }).first()); await p.waitForTimeout(600)
      await tap(p, p.getByRole('button', { name: 'Highlight' }).first()); await drag(p, 0.09, 0.135, 0.92, 0.205, 30); await p.waitForTimeout(500)
      await tap(p, p.getByRole('button', { name: 'Rectangle' }).first()); await drag(p, 0.09, 0.405, 0.6, 0.44, 30); await p.waitForTimeout(500)
      await tap(p, p.getByRole('button', { name: 'Save and download' }))
      await done(p)
    }],
    ['compress', async (p) => {
      await open(p, 'compress')
      await choose(p, [f.scanned]); await p.waitForTimeout(900)
      await tap(p, p.locator('label').filter({ hasText: 'Strong' })); await p.waitForTimeout(400)
      await tap(p, p.getByRole('button', { name: 'Compress PDF' }))
      await done(p); await p.waitForTimeout(1000)
      await tap(p, p.getByRole('link', { name: 'Size analysis' })); await p.waitForTimeout(1500)
    }],
    ...simple,
    ['redact', async (p) => {
      await open(p, 'redact')
      await choose(p, [f.report]); await p.waitForTimeout(800)
      await tap(p, p.getByRole('button', { name: 'Find and mark' }))
      await p.getByText(/Marked areas: [1-9]/).waitFor(); await p.waitForTimeout(1500)
      await tap(p, p.getByRole('button', { name: 'Redact and download' }))
      await done(p)
    }],
    ['sign', async (p) => {
      await open(p, 'sign')
      await choose(p, [f.report]); await p.waitForTimeout(600)
      await tap(p, p.getByRole('button', { name: 'Next page' }).first()); await p.waitForTimeout(500)
      await tap(p, p.locator('label').filter({ has: p.getByRole('radio', { name: 'Type' }) }))
      await tap(p, p.getByLabel('Your name'))
      await p.keyboard.type('Maria Lopez', { delay: 90 }); await p.waitForTimeout(400)
      await tap(p, p.getByRole('button', { name: 'Use this signature' })); await p.waitForTimeout(1000)
      await tap(p, p.getByRole('button', { name: 'Sign and download' }))
      await done(p)
    }],
    ['workflow', async (p) => {
      await open(p, 'workflow')
      await choose(p, [f.report, f.reportV2]); await p.waitForTimeout(600)
      for (const op of ['pageNumbers', 'watermark', 'compress']) {
        await glide(p, p.getByLabel('Add', { exact: true }))
        await p.getByLabel('Add', { exact: true }).selectOption(op); await p.waitForTimeout(300)
        await tap(p, p.getByRole('button', { name: 'Add', exact: true })); await p.waitForTimeout(300)
      }
      await tap(p, p.getByLabel('Watermark text')); await p.getByLabel('Watermark text').fill('')
      await p.keyboard.type('DRAFT', { delay: 120 }); await p.waitForTimeout(400)
      await tap(p, p.getByRole('button', { name: 'Run workflow' }))
      await done(p)
    }],
    ['compare', async (p) => {
      await open(p, 'compare')
      await choose(p, [f.report, f.reportV2]); await p.waitForTimeout(600)
      await tap(p, p.getByRole('button', { name: 'Compare' }).first())
      await done(p); await p.waitForTimeout(800)
      await p.getByText('Original p. 2').first().scrollIntoViewIfNeeded()
      await scroll(p, 300); await p.waitForTimeout(1200)
      await tap(p, p.locator('label').filter({ has: p.getByRole('radio', { name: 'Side by side' }) })); await p.waitForTimeout(1200)
    }],
  ]
  for (const [name, play] of only.length ? GIFS.filter(([n]) => only.includes(`gif:${n}`)) : GIFS) {
    const vdir = join(tmp, `video-${name}`)
    const vctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: vdir, size: { width: 1280, height: 800 } }, acceptDownloads: true })
    await vctx.addInitScript(quiet, HOWTOS)
    await vctx.addInitScript(pointer)
    const vp = await vctx.newPage()
    vp.setDefaultTimeout(30000)
    try {
      await play(vp)
      await vp.waitForTimeout(1800) // hold the last frame
      const video = await vp.video().path()
      await vctx.close()
      // The frame has a transparent window: the video goes under it, so its corners come out rounded.
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.8', '-i', video, '-i', FRAME, '-filter_complex',
        '[0]fps=8,scale=896:560:flags=lanczos,pad=960:660:32:68[v];[v][1]overlay,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', join(HOWTO, `${name}.gif`)])
      console.log(`✓ gif ${name}`)
    } catch (e) {
      await vctx.close().catch(() => {})
      failed.push(`gif:${name}`)
      console.log(`✗ gif ${name}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
    }
  }
} finally {
  await browser.close()
  server.kill()
  rmSync(tmp, { recursive: true, force: true })
}
if (failed.length) { console.log(`failed: ${failed.join(', ')}`); process.exit(1) }
