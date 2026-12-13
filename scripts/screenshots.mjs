// README screenshots and GIFs from the production build (`npm run build` first).
// Usage: node scripts/screenshots.mjs [tool-path ...]   → docs/images/*.webp, docs/images/*.gif
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { demoFiles } from './demo-assets.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4183
const BASE = `http://localhost:${PORT}/pdfile`
const OUT = 'docs/images'
const tmp = mkdtempSync(join(tmpdir(), 'pdfile-shots-'))
mkdirSync(OUT, { recursive: true })
const only = process.argv.slice(2)

const f = await demoFiles(tmp)
const VIEW = { width: 1280, height: 860 }
const GIF_TOOLS = ['merge', 'redact', 'sign', 'workflow', 'compare']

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
async function drag(page, x1, y1, x2, y2) {
  const img = page.locator('img[draggable=false]').first()
  await img.waitFor()
  await page.waitForTimeout(400)
  const b = await img.boundingBox()
  await page.mouse.move(b.x + x1 * b.width, b.y + y1 * b.height)
  await page.mouse.down()
  await page.mouse.move(b.x + x2 * b.width, b.y + y2 * b.height, { steps: 8 })
  await page.mouse.up()
}

// [path, setup, { gif }] — setup leaves the page in the state worth showing.
const SHOTS = [
  // Organize pages
  ['merge', upload([f.report, f.reportV2, f.form])],
  ['split', upload([f.report])],
  ['alternate-mix', upload([f.report, f.reportV2])],
  ['pages-per-sheet', upload([f.report])],
  ['remove-pages', async (p) => { await upload([f.report])(p); await p.getByRole('checkbox', { name: 'Page 5' }).click(); await p.getByRole('checkbox', { name: 'Page 6' }).click() }],
  ['extract-pages', async (p) => { await upload([f.report])(p); await p.getByRole('checkbox', { name: 'Page 3' }).click(); await p.getByRole('checkbox', { name: 'Page 4' }).click() }],
  ['organize', upload([f.report])],
  // Optimize & repair
  ['compress', upload([f.report])],
  ['ocr', upload([f.scanned])],
  ['repair', upload([f.report])],
  ['pdf-to-pdfa', upload([f.report])],
  // Create & convert to PDF
  ['image-to-pdf', upload([f.landscape, f.sunset, f.scanPhoto]), { output: 'Convert to PDF' }],
  ['scan', async (p) => { await upload([f.scanPhoto])(p); await p.getByRole('radio', { name: 'Grayscale' }).check({ force: true }) }, { output: 'Create PDF' }],
  ['create-pdf', async (p) => {
    const ed = p.getByRole('textbox', { name: 'Document text' })
    await ed.click()
    await p.keyboard.type('Weekly update')
    await click(p, 'button', 'Heading')
    await p.keyboard.press('End'); await p.keyboard.press('Enter')
    await click(p, 'button', 'Normal text')
    await p.keyboard.type('This week we finished the new editor and fixed twelve bugs. ')
    await p.keyboard.press('Enter')
    await click(p, 'button', 'Bulleted list')
    await p.keyboard.type('Editor ready for testing'); await p.keyboard.press('Enter')
    await p.keyboard.type('Docs updated'); await p.keyboard.press('Enter')
    await p.keyboard.type('Release next Monday')
  }],
  ['text-to-pdf', upload([f.markdown]), { output: 'Convert to PDF' }],
  ['html-to-pdf', upload([f.html]), { output: 'Convert to PDF' }],
  ['word-to-pdf', upload([f.docx]), { output: 'Convert to PDF' }],
  ['excel-to-pdf', upload([f.xlsx]), { output: 'Convert to PDF' }],
  ['powerpoint-to-pdf', upload([f.pptx]), { output: 'Convert to PDF', outPage: 2 }],
  ['epub-to-pdf', upload([f.epub]), { output: 'Convert to PDF' }],
  // Convert from PDF
  ['pdf-to-image', upload([f.report])],
  ['extract-images', upload([f.report])],
  ['pdf-to-word', upload([f.report])],
  ['pdf-to-excel', upload([f.report])],
  ['pdf-to-powerpoint', upload([f.report])],
  ['pdf-to-html', upload([f.report])],
  ['pdf-to-epub', upload([f.report])],
  ['pdf-to-csv', upload([f.report])],
  ['pdf-to-text', upload([f.report])],
  // Edit
  ['edit', async (p) => {
    await upload([f.report])(p); await next(p, 1)
    await click(p, 'button', 'Highlight'); await drag(p, 0.09, 0.135, 0.92, 0.205)
    await click(p, 'button', 'Rectangle'); await drag(p, 0.09, 0.405, 0.6, 0.44)
  }],
  ['rotate', upload([f.report])],
  ['crop', upload([f.report])],
  ['page-numbers', upload([f.report])],
  ['watermark', upload([f.report])],
  ['flatten', upload([f.form])],
  // Forms & signing
  ['forms', upload([f.form])],
  ['create-form', upload([f.report])],
  ['sign', async (p) => {
    await upload([f.report])(p); await next(p, 1)
    await p.getByRole('radio', { name: 'Type' }).evaluate((el) => el.click())
    await p.getByLabel('Your name').fill('Maria Lopez')
    await click(p, 'button', 'Use this signature')
  }],
  // Security & privacy
  ['protect', upload([f.report])],
  ['unlock', upload([() => f.locked])],
  ['redact', async (p) => {
    await upload([f.report])(p)
    await click(p, 'button', 'Find and mark')
    await p.getByText(/Marked areas: [1-9]/).waitFor()
  }],
  ['redaction-check', upload([f.report])],
  ['privacy-check', upload([f.report])],
  ['metadata', upload([f.report])],
  // Analyze & automate
  ['compare', async (p) => {
    await upload([f.report, f.reportV2])(p)
    await click(p, 'button', 'Compare')
    await p.getByRole('heading', { name: 'Done!' }).waitFor({ timeout: 60000 })
  }],
  ['size-analyzer', upload([f.report])],
  ['workflow', async (p) => {
    await p.evaluate(() => localStorage.removeItem('pdfile-workflow')); await p.reload()
    await upload([f.report, f.reportV2])(p)
    for (const op of ['pageNumbers', 'watermark', 'compress']) {
      await p.getByLabel('Add', { exact: true }).selectOption(op)
      await p.getByRole('button', { name: 'Add', exact: true }).click()
    }
    await p.getByLabel('Watermark text').fill('DRAFT')
  }],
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
  await ctx.addInitScript(() => localStorage.setItem('lang', 'en'))
  const page = await ctx.newPage()
  page.setDefaultTimeout(30000)

  const run = only.length ? SHOTS.filter(([p]) => only.includes(p) || only.includes('home')) : SHOTS
  if (!only.length || only.includes('home')) {
    await page.goto(`${BASE}/`)
    await settle(page, 500)
    await page.screenshot({ path: join(tmp, 'home.png') })
    toWebp(join(tmp, 'home.png'), join(OUT, 'home.webp'))
  }
  // An encrypted copy of the report, made with the Protect tool, for the Unlock screenshot.
  if (run.some(([p]) => p === 'unlock')) {
    await page.goto(`${BASE}/protect`)
    await upload([f.report])(page)
    await page.getByLabel('Password', { exact: true }).fill('northwind-2026')
    await page.getByLabel('Repeat password').fill('northwind-2026')
    await click(page, 'button', 'Protect PDF')
    const r = await finish(page)
    f.locked = { name: 'annual-report-protected.pdf', mimeType: 'application/pdf', buffer: r }
  }
  for (const [path, setup, opts = {}] of run) {
    try {
      if (GIF_TOOLS.includes(path) && !only.includes(path)) continue // the README shows the GIF instead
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

  // GIFs: short recorded walkthroughs of the main flows.
  const GIFS = [
    ['merge', async (p) => {
      await p.goto(`${BASE}/merge`); await p.waitForTimeout(800)
      await upload([f.report, f.reportV2, f.form])(p); await settle(p, 1500)
      await click(p, 'button', 'Merge PDFs')
      await p.getByRole('heading', { name: 'Done!' }).waitFor()
    }],
    ['redact', async (p) => {
      await p.goto(`${BASE}/redact`); await p.waitForTimeout(800)
      await upload([f.report])(p); await settle(p, 1200)
      await click(p, 'button', 'Find and mark')
      await p.getByText(/Marked areas: [1-9]/).waitFor(); await p.waitForTimeout(2000)
      await click(p, 'button', 'Redact and download')
      await p.getByRole('heading', { name: 'Done!' }).waitFor()
    }],
    ['sign', async (p) => {
      await p.goto(`${BASE}/sign`); await p.waitForTimeout(800)
      await upload([f.report])(p); await settle(p, 800)
      await next(p, 1); await p.waitForTimeout(600)
      await p.getByRole('radio', { name: 'Type' }).evaluate((el) => el.click())
      await p.getByLabel('Your name').pressSequentially('Maria Lopez', { delay: 90 })
      await p.waitForTimeout(500)
      await click(p, 'button', 'Use this signature'); await p.waitForTimeout(1200)
      await click(p, 'button', 'Sign and download')
      await p.getByRole('heading', { name: 'Done!' }).waitFor()
    }],
    ['workflow', async (p) => {
      await p.goto(`${BASE}/workflow`); await p.evaluate(() => localStorage.removeItem('pdfile-workflow')); await p.reload(); await p.waitForTimeout(800)
      await upload([f.report, f.reportV2])(p); await settle(p, 800)
      for (const op of ['pageNumbers', 'watermark', 'compress']) {
        await p.getByLabel('Add', { exact: true }).selectOption(op); await p.waitForTimeout(300)
        await p.getByRole('button', { name: 'Add', exact: true }).click(); await p.waitForTimeout(600)
      }
      await p.getByLabel('Watermark text').fill('')
      await p.getByLabel('Watermark text').pressSequentially('DRAFT', { delay: 120 })
      await p.waitForTimeout(600)
      await click(p, 'button', 'Run workflow')
      await p.getByRole('heading', { name: 'Done!' }).waitFor({ timeout: 90000 })
    }],
    ['compare', async (p) => {
      await p.goto(`${BASE}/compare`); await p.waitForTimeout(800)
      await upload([f.report, f.reportV2])(p); await settle(p, 800)
      await click(p, 'button', 'Compare')
      await p.getByRole('heading', { name: 'Done!' }).waitFor({ timeout: 60000 })
      await p.waitForTimeout(800)
      await p.getByText('Original p. 2').first().scrollIntoViewIfNeeded()
      await p.mouse.wheel(0, 300); await p.waitForTimeout(1500)
      await p.getByRole('radio', { name: 'Side by side' }).check({ force: true }); await p.waitForTimeout(1500)
    }],
  ]
  for (const [name, flow] of only.length ? GIFS.filter(([n]) => only.includes(`gif:${n}`)) : GIFS) {
    const vdir = join(tmp, `video-${name}`)
    const vctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: vdir, size: { width: 1280, height: 800 } }, acceptDownloads: true })
    await vctx.addInitScript(() => localStorage.setItem('lang', 'en'))
    const vp = await vctx.newPage()
    vp.setDefaultTimeout(30000)
    try {
      await flow(vp)
      await vp.waitForTimeout(2000) // hold the last frame
      const video = await vp.video().path()
      await vctx.close()
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.6', '-i', video, '-vf',
        'fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', join(OUT, `${name}.gif`)])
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
