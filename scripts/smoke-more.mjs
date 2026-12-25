// Browser checks for the tools added after the comparison with other PDF sites.
import { PDFDocument, PDFName, PDFHexString, StandardFonts, degrees, rgb } from 'pdf-lib'
import JSZip from 'jszip'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const UTIF = createRequire(import.meta.url)('utif')

/** 24-bit BMP of w×h filled with one colour. */
function bmp(w, h, [r, g, b]) {
  const row = Math.ceil((w * 3) / 4) * 4
  const buf = Buffer.alloc(54 + row * h)
  buf.write('BM', 0); buf.writeUInt32LE(buf.length, 2); buf.writeUInt32LE(54, 10)
  buf.writeUInt32LE(40, 14); buf.writeInt32LE(w, 18); buf.writeInt32LE(h, 22); buf.writeUInt16LE(1, 26); buf.writeUInt16LE(24, 28)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) buf.set([b, g, r], 54 + y * row + x * 3)
  return buf
}
// 2×2 red GIF.
const GIF = Buffer.from('R0lGODdhAgACAIAAAP8AAP///ywAAAAAAgACAAACAoRRADs=', 'base64')

/** PDF with page texts and top-level bookmarks [title, page]. */
async function outlinePdf(name, texts, bookmarks) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  texts.forEach((t) => doc.addPage([400, 500]).drawText(t, { x: 40, y: 400, size: 18, font }))
  if (bookmarks.length) {
    const ctx = doc.context
    const root = ctx.nextRef()
    const refs = bookmarks.map(() => ctx.nextRef())
    bookmarks.forEach(([title, p], i) => {
      const d = { Title: PDFHexString.fromText(title), Parent: root, Dest: [doc.getPage(p).ref, 'XYZ', null, null, null] }
      if (i > 0) d.Prev = refs[i - 1]
      if (i < refs.length - 1) d.Next = refs[i + 1]
      ctx.assign(refs[i], ctx.obj(d))
    })
    ctx.assign(root, ctx.obj({ Type: 'Outlines', First: refs[0], Last: refs[refs.length - 1], Count: refs.length }))
    doc.catalog.set(PDFName.of('Outlines'), root)
  }
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) }
}

export async function moreChecks({ page, check, finish, makePdf, pageCount, pdfText, BASE }) {
  let r
  const zipNames = async (bytes) => Object.keys((await JSZip.loadAsync(bytes)).files).sort()

  // Merge a mix of file types, page by page
  {
    const fx = (n) => ({ name: n, mimeType: '', buffer: readFileSync(`src/test/fixtures/${n}`) })
    const tile = (i) => page.locator('main li [role=group]').nth(i)
    await page.goto(`${BASE}/merge`)
    await page.locator('input[type=file]').setInputFiles([await makePdf('mix', 3), fx('doc.docx'), fx('book.xlsx'), fx('deck.pptx'), fx('plain.jpg'), { name: 'pis.docx', mimeType: '', buffer: Buffer.from('nonsense') }])
    await page.getByText('Səhifələri düz', { exact: true }).click({ timeout: 60000 })
    check(await page.getByText('pis.docx').first().isVisible() && await page.getByRole('alert').count() === 1, 'merge mix: a broken file is reported, the rest load')
    const total = await page.locator('main li [role=group]').count()
    check((await tile(0).getAttribute('aria-label')) === '1: mix.pdf, Səhifə 1' && (await tile(total - 1).getAttribute('aria-label')).includes('plain.jpg'), `merge mix: every page of every file is shown in order (${total})`)
    // Keep pages 1 and 3 of the PDF, turn page 1, then drag the Word page to the front.
    await tile(1).hover(); await tile(1).getByRole('button', { name: 'Sil' }).click()
    await tile(0).hover(); await tile(0).getByRole('button', { name: 'Fırlat' }).click()
    const [from, to] = [await tile(2).boundingBox(), await tile(0).boundingBox()]
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down()
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 }); await page.mouse.up()
    await page.waitForFunction(() => document.querySelector('main li [role=group]')?.getAttribute('aria-label')?.includes('doc.docx'), null, { timeout: 5000 })
    await page.getByText('Faylları düz', { exact: true }).click()
    check(await page.getByText('Səhifələri dəyişmisiniz').isVisible(), 'merge mix: the files view says the pages were changed')
    await page.getByRole('button', { name: 'Bir PDF-də birləşdir' }).click()
    r = await finish(60000)
    const txt = await pdfText(r.bytes)
    const angles = (await PDFDocument.load(r.bytes)).getPages().slice(0, 3).map((p) => p.getRotation().angle)
    check(r.name === 'mix-merged.pdf' && txt.length === total - 1 && txt[0].includes('Müqavilə') && txt[1] === 'page 1' && txt[2] === 'page 3' && angles.join() === '0,90,0', `merge mix: PDF, Word, Excel, PowerPoint and a photo in one PDF, pages as arranged (${txt.length}; ${angles})`)
    // The other tab only takes PDFs: it gets the converted files.
    await page.goto(`${BASE}/merge`)
    await page.locator('input[type=file]').setInputFiles([fx('old.ppt'), fx('doc.docx')])
    await page.locator('aside').waitFor({ timeout: 60000 })
    await page.getByRole('link', { name: 'Növbə ilə' }).click()
    check(await page.getByText('doc.pdf').first().waitFor({ timeout: 10000 }).then(() => true, () => false) && await page.getByRole('alert').count() === 0, 'merge mix: converted files move to the other tab')
  }

  // Split by bookmarks
  const book = await outlinePdf('kitab.pdf', ['Intro', 'a', 'Chapter', 'b', 'c'], [['Giriş', 0], ['Fəsil 1: Başlanğıc', 2]])
  await page.goto(`${BASE}/split`)
  await page.locator('input[type=file]').setInputFiles([book])
  await page.getByRole('radio', { name: 'Əlfəcinlərə görə' }).check({ force: true })
  await page.getByText('2 fayl yaranacaq').waitFor({ timeout: 10000 })
  await page.getByRole('button', { name: 'PDF-i böl' }).click()
  r = await finish()
  check((await zipNames(r.bytes)).join() === '01 Giriş.pdf,02 Fəsil 1 Başlanğıc.pdf', `split by bookmarks: files named after sections (${await zipNames(r.bytes)})`)

  // Split by text
  const inv = await outlinePdf('fakturalar.pdf', ['FAKTURA 1', 'detal', 'Faktura 2', 'detal'], [])
  await page.goto(`${BASE}/split`)
  await page.locator('input[type=file]').setInputFiles([inv])
  await page.getByRole('radio', { name: 'Mətnə görə' }).check({ force: true })
  await page.getByLabel('Axtarılan mətn').fill('faktura')
  await page.getByText('2 fayl yaranacaq').waitFor({ timeout: 10000 })
  await page.getByRole('button', { name: 'PDF-i böl' }).click()
  r = await finish()
  check((await zipNames(r.bytes)).join() === 'fakturalar-1-2.pdf,fakturalar-3-4.pdf', `split by text: a file per invoice (${await zipNames(r.bytes)})`)

  // Split by size
  const c = await makePdf('olcu', 6)
  await page.goto(`${BASE}/split`)
  await page.locator('input[type=file]').setInputFiles([c])
  await page.getByRole('radio', { name: 'Ölçüyə görə' }).check({ force: true })
  await page.getByLabel(/maksimum ölçüsü/).fill('0.0012')
  await page.getByRole('button', { name: 'PDF-i böl' }).click()
  r = await finish()
  const sizeParts = await JSZip.loadAsync(r.bytes)
  const sizes = await Promise.all(Object.values(sizeParts.files).map((f) => f.async('uint8array')))
  check(sizes.length > 1 && sizes.every((s) => s.length <= 0.0012 * 1024 * 1024), `split by size: ${sizes.length} parts under the limit`)

  // Split in half
  await page.goto(`${BASE}/split`)
  await page.locator('input[type=file]').setInputFiles([c])
  await page.getByRole('radio', { name: 'Ortadan yarıya' }).check({ force: true })
  await page.getByRole('button', { name: 'PDF-i böl' }).click()
  r = await finish()
  check((await pageCount(r.bytes)) === 12 && r.name === 'olcu-halves.pdf', 'split in half: twice the pages')

  // Alternate & mix: fronts 1..3, backs scanned in reverse
  const fronts = await makePdf('onler', 3)
  const backs = await makePdf('arxalar', 3)
  await page.goto(`${BASE}/alternate-mix`)
  await page.locator('input[type=file]').setInputFiles([fronts, backs])
  await page.getByRole('switch', { name: 'İkinci faylı tərsinə çevir' }).click()
  await page.getByRole('button', { name: 'Qarışdır' }).click()
  r = await finish()
  const mixed = (await PDFDocument.load(r.bytes)).getPages().map((p) => Math.round(p.getWidth()))
  check(r.name === 'onler-mixed.pdf' && mixed.join() === '400,402,401,401,402,400', `alternate: interleaved, second reversed (${mixed})`)

  // Pages per sheet
  await page.goto(`${BASE}/pages-per-sheet`)
  await page.locator('input[type=file]').setInputFiles([c])
  await page.getByRole('radio', { name: '4' }).check({ force: true })
  await page.getByRole('switch', { name: /çərçivə/ }).click()
  await page.getByRole('button', { name: 'Vərəqlərə yerləşdir' }).click()
  r = await finish()
  check((await pageCount(r.bytes)) === 2 && r.name === 'olcu-4-up.pdf', 'pages per sheet: 6 pages on 2 sheets')

  // Header/footer and Bates (Bates continues across two files)
  const two = await makePdf('iki', 2)
  const three = await makePdf('uc', 3)
  await page.goto(`${BASE}/page-numbers`)
  await page.locator('input[type=file]').setInputFiles([two, three])
  await page.getByRole('radio', { name: 'Bates' }).check({ force: true })
  await page.getByLabel('Prefiks').fill('İŞ-')
  await page.getByLabel(/Rəqəm sayı/).fill('4')
  await page.getByRole('button', { name: 'Bates nömrələri əlavə et' }).click()
  await page.getByRole('heading', { name: 'Hazırdır!' }).waitFor({ timeout: 20000 })
  check(await page.getByText('Bates nömrələri: İŞ-0001 – İŞ-0005').isVisible(), 'bates: range across both files shown')
  r = await finish()
  const bz = await JSZip.loadAsync(r.bytes)
  const second = await bz.file('uc-bates.pdf').async('uint8array')
  const bt = await pdfText(second)
  check(bt[0].includes('İŞ-0003') && bt[2].includes('İŞ-0005'), `bates: second file continues the numbering (${bt.join(' | ')})`)

  await page.goto(`${BASE}/page-numbers`)
  await page.locator('input[type=file]').setInputFiles([three])
  await page.getByRole('radio', { name: 'Başlıq / altlıq' }).check({ force: true })
  await page.getByRole('button', { name: 'Başlıq və altlıq əlavə et' }).click()
  r = await finish()
  const ht = await pdfText(r.bytes)
  check(r.name === 'uc-header-footer.pdf' && ht[1].includes('uc') && ht[1].includes('2 / 3'), `header/footer: file name and page of total (${ht[1]})`)

  // Metadata, privacy check, size analyzer on a file with hidden data
  const leakyDoc = await PDFDocument.create()
  const lf = await leakyDoc.embedFont(StandardFonts.Helvetica)
  leakyDoc.addPage([400, 400]).drawText('plan', { x: 40, y: 300, size: 20, font: lf })
  leakyDoc.setTitle('Plan'); leakyDoc.setAuthor('Ali Hasanov')
  leakyDoc.addJavaScript('hello', 'app.alert("hi")')
  await leakyDoc.attach(new TextEncoder().encode('salary,1000'), 'salary.csv', { mimeType: 'text/csv' })
  const leaky = { name: 'gizli-melumat.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await leakyDoc.save()) }

  await page.goto(`${BASE}/metadata`)
  await page.locator('input[type=file]').setInputFiles([leaky])
  await page.getByLabel('Müəllif').waitFor({ timeout: 10000 })
  check(await page.getByLabel('Müəllif').inputValue() === 'Ali Hasanov', 'metadata: author read from the file')
  await page.getByLabel('Müəllif').fill('Aynur Əliyeva')
  await page.getByLabel('Açar sözlər').fill('hesabat, 2026')
  await page.getByRole('button', { name: 'Yadda saxla' }).click()
  r = await finish()
  const md = await PDFDocument.load(r.bytes)
  check(md.getAuthor() === 'Aynur Əliyeva' && md.getKeywords() === 'hesabat, 2026', `metadata: new author and keywords saved (${md.getAuthor()})`)

  await page.goto(`${BASE}/privacy-check`)
  await page.locator('input[type=file]').setInputFiles([leaky])
  await page.getByText('3 riskli məqam tapıldı').waitFor({ timeout: 10000 }).catch(() => {})
  check(await page.getByText(/riskli məqam tapıldı/).isVisible() && await page.getByText('salary.csv', { exact: false }).isVisible(), 'privacy: findings listed (attachment name shown)')
  await page.getByRole('button', { name: 'Təmizlə və yüklə' }).click()
  r = await finish()
  const pc = await PDFDocument.load(r.bytes)
  const raw = r.bytes.toString('latin1')
  check(r.name === 'gizli-melumat-clean.pdf' && !pc.getAuthor() && !raw.includes('JavaScript') && !raw.includes('EmbeddedFiles'), 'privacy: cleaned file has no author, scripts or attachments')

  await page.goto(`${BASE}/size-analyzer`)
  await page.locator('input[type=file]').setInputFiles([leaky])
  check(await page.getByText(/bayt haraya gedir/).waitFor({ timeout: 10000 }).then(() => true, () => false) && await page.getByRole('cell', { name: /Əlavə fayllar/ }).isVisible(), 'size analyzer: categories shown, attachment counted')

  // Flatten: a filled form becomes plain page content
  const formDoc = await PDFDocument.create()
  const ff = await formDoc.embedFont(StandardFonts.Helvetica)
  const fp = formDoc.addPage([400, 400])
  const tf = formDoc.getForm().createTextField('name')
  tf.setText('Leyla')
  tf.addToPage(fp, { x: 50, y: 300, width: 200, height: 24, font: ff })
  const formPdf = { name: 'anket.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await formDoc.save()) }
  await page.goto(`${BASE}/flatten`)
  await page.locator('input[type=file]').setInputFiles([formPdf])
  await page.getByRole('button', { name: 'Düzləşdir' }).click()
  await page.getByRole('heading', { name: 'Hazırdır!' }).waitFor({ timeout: 20000 })
  check(await page.getByText('Düzləşdirildi: 1 form sahəsi, 0 şərh.').isVisible(), 'flatten: result note')
  r = await finish()
  const flat = await PDFDocument.load(r.bytes)
  check(r.name === 'anket-flattened.pdf' && flat.getForm().getFields().length === 0 && (await pdfText(r.bytes))[0].includes('Leyla'), 'flatten: no fields left, value kept as text')

  // Compress to a target size
  const heavyDoc = await PDFDocument.create()
  const hp = heavyDoc.addPage([300, 200])
  hp.drawImage(await heavyDoc.embedJpg(readFileSync('src/test/fixtures/big.jpg')), { x: 0, y: 0, width: 300, height: 200 })
  const heavy = { name: 'agir.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await heavyDoc.save()) }
  const targetKb = Math.round(heavy.buffer.length / 1024 / 3)
  // Random bytes in an attachment can't be compressed: 10 KB is out of reach.
  await heavyDoc.attach(Uint8Array.from({ length: 40000 }, () => Math.floor(Math.random() * 256)), 'noise.bin')
  const stuck = { name: 'agir2.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await heavyDoc.save()) }
  await page.goto(`${BASE}/compress`)
  await page.locator('input[type=file]').setInputFiles([heavy])
  await page.getByRole('radio', { name: /Hədəf ölçü/ }).check({ force: true })
  await page.getByLabel('Və ya öz ölçünüz (KB)').fill(String(targetKb))
  await page.getByRole('button', { name: 'PDF-i sıx' }).click()
  await page.getByRole('heading', { name: 'Hazırdır!' }).waitFor({ timeout: 60000 })
  const reachedNote = await page.getByText(/Hədəfə çatıldı/).isVisible()
  r = await finish()
  check(reachedNote && r.bytes.length <= targetKb * 1024, `compress to target: ${heavy.buffer.length} → ${r.bytes.length} bytes (target ${targetKb} KB)`)

  await page.goto(`${BASE}/compress`)
  await page.locator('input[type=file]').setInputFiles([stuck])
  await page.getByRole('radio', { name: /Hədəf ölçü/ }).check({ force: true })
  await page.getByLabel('Və ya öz ölçünüz (KB)').fill('10')
  await page.getByRole('button', { name: 'PDF-i sıx' }).click()
  await page.getByRole('heading', { name: 'Hazırdır!' }).waitFor({ timeout: 60000 })
  check(await page.getByText(/qədər kiçilmədi: ən kiçik nəticə/).isVisible(), 'compress to target: says honestly when the target is out of reach')

  // Image → PDF: GIF, BMP, TIFF, SVG and a .jfif JPEG
  const tifRgba = new Uint8Array(30 * 20 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 256))
  const tif = Buffer.from(UTIF.encodeImage(tifRgba, 30, 20))
  const svg = Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#2563eb"/><text x="20" y="60" font-size="30">pdfile</text></svg>')
  await page.goto(`${BASE}/image-to-pdf`)
  await page.locator('input[type=file]').setInputFiles([
    { name: 'a.gif', mimeType: 'image/gif', buffer: GIF },
    { name: 'b.bmp', mimeType: 'image/bmp', buffer: bmp(40, 30, [0, 160, 0]) },
    { name: 'c.tif', mimeType: 'image/tiff', buffer: tif },
    { name: 'd.svg', mimeType: 'image/svg+xml', buffer: svg },
    { name: 'e.jfif', mimeType: 'image/jpeg', buffer: readFileSync('src/test/fixtures/plain.jpg') },
  ])
  await page.getByRole('button', { name: 'PDF-ə çevir' }).click()
  r = await finish()
  const fmts = await PDFDocument.load(r.bytes)
  const svgPage = fmts.getPage(3).getSize()
  // Pages are A4 by default; the wide SVG gets a landscape page.
  check(fmts.getPageCount() === 5 && svgPage.width > svgPage.height, `image→pdf: GIF, BMP, TIFF, SVG, JFIF → 5 pages (svg page ${Math.round(svgPage.width)}×${Math.round(svgPage.height)})`)

  // A real HEIC photo is decoded by libheif (loaded on demand from /vendor/libheif)
  await page.goto(`${BASE}/image-to-pdf`)
  await page.locator('input[type=file]').setInputFiles([{ name: 'photo.heic', mimeType: 'image/heic', buffer: readFileSync('src/test/fixtures/photo.heic') }])
  await page.getByRole('button', { name: 'PDF-ə çevir' }).click()
  r = await finish()
  check((await PDFDocument.load(r.bytes)).getPageCount() === 1, 'image→pdf: HEIC photo decoded with libheif')

  // A broken HEIC file gets a clear message
  const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(40)])
  await page.goto(`${BASE}/image-to-pdf`)
  await page.locator('input[type=file]').setInputFiles([{ name: 'foto.heic', mimeType: 'image/heic', buffer: heic }])
  check(await page.getByText(/HEIC\/HEIF fotodur/).waitFor({ timeout: 5000 }).then(() => true, () => false), 'image→pdf: undecodable HEIC explained')

  // PDF → TIFF (one multi-page file)
  await page.goto(`${BASE}/pdf-to-image`)
  await page.locator('input[type=file]').setInputFiles([three])
  await page.getByRole('radio', { name: 'TIFF' }).check({ force: true })
  await page.getByRole('radio', { name: '72 DPI', exact: false }).first().check({ force: true }).catch(() => {})
  await page.getByRole('button', { name: 'Şəkillərə çevir' }).click()
  r = await finish()
  const tifPages = UTIF.decode(r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.length))
  check(r.name === 'uc.tif' && tifPages.length === 3, `pdf→tiff: one TIFF with 3 pages (${r.name}, ${tifPages.length})`)

  // Auto-redact: e-mail and phone found, marked and removed; other pages keep their text
  const pii = await outlinePdf('pii', ['Mail: a.b@mail.az', 'Tel: +994 50 123 45 67', 'Clean page'], [])
  await page.goto(`${BASE}/redact`)
  await page.locator('input[type=file]').setInputFiles([pii])
  await page.getByRole('button', { name: 'Tap və işarələ' }).click()
  check(await page.getByText(/E-poçt: 1, Telefon: 1/).waitFor({ timeout: 10000 }).then(() => true, () => false), 'redact: auto-find marks the e-mail and the phone')
  await page.getByRole('button', { name: 'Gizlət və yüklə' }).click()
  r = await finish()
  const autoRed = await pdfText(r.bytes)
  check(!autoRed.join(' ').includes('mail.az') && !autoRed.join(' ').includes('123') && autoRed[2].includes('Clean'), `redact: auto-found data is gone (${JSON.stringify(autoRed)})`)

  // Redaction check: text under a drawn black box is found and removed; visible text is not flagged
  const fake = await PDFDocument.create()
  const helv = await fake.embedFont(StandardFonts.Helvetica)
  const fakePage = fake.addPage([400, 300])
  fakePage.drawText('Visible line', { x: 40, y: 220, size: 18, font: helv })
  fakePage.drawText('SECRET 12345', { x: 40, y: 150, size: 18, font: helv })
  fakePage.drawRectangle({ x: 36, y: 144, width: 140, height: 24 })
  // Boxes over a part of a line, across and up the page; dots, blanks and wide gaps are not hidden text
  fakePage.drawText('Card number 9876 5432 is mine', { x: 40, y: 100, size: 14, font: helv })
  fakePage.drawRectangle({ x: 40 + helv.widthOfTextAtSize('Card number ', 14) - 1, y: 96, width: helv.widthOfTextAtSize('9876 5432', 14) + 2, height: 16 })
  fakePage.drawText('Code QWERTY open', { x: 380, y: 100, size: 14, font: helv, rotate: degrees(90) })
  fakePage.drawRectangle({ x: 366, y: 100 + helv.widthOfTextAtSize('Code ', 14) - 1, width: 18, height: helv.widthOfTextAtSize('QWERTY', 14) + 2, color: rgb(1, 1, 1) })
  fakePage.drawText('Chapter one ................ 12   Name: ____________', { x: 40, y: 60, size: 12, font: helv })
  fake.addPage([400, 300]).drawText('Second page', { x: 40, y: 150, size: 18, font: helv })
  await page.goto(`${BASE}/redaction-check`)
  await page.locator('input[type=file]').setInputFiles([{ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await fake.save()) }])
  check(await page.getByText('«SECRET 12345»').waitFor({ timeout: 15000 }).then(() => true, () => false) && !(await page.getByText('«Visible line»').isVisible()),
    'redaction check: text under a black box found, visible text not flagged')
  const found = await page.getByRole('list', { name: 'Görünməyən mətn' }).innerText()
  check(found.includes('«9876 5432»') && found.includes('«QWERTY»') && (found.match(/«/g) ?? []).length === 3, `redaction check: partly covered lines found, leaders and blanks not (${found.replace(/\s+/g, ' ')})`)
  await page.getByRole('button', { name: 'Gizli mətni sil və yüklə' }).click()
  r = await finish()
  const fixed = await pdfText(r.bytes)
  check(!/SECRET|9876|QWERTY/.test(fixed.join(' ')) && fixed[1].includes('Second page'), `redaction check: hidden text removed (${JSON.stringify(fixed)})`)

  // PDF → Word on a scan: OCR fills in the text
  const scan = await PDFDocument.create()
  const scanImg = await scan.embedPng(new Uint8Array(readFileSync('src/test/fixtures/ocr-az.png')))
  scan.addPage([scanImg.width * 0.72, scanImg.height * 0.72]).drawImage(scanImg, { x: 0, y: 0, width: scanImg.width * 0.72, height: scanImg.height * 0.72 })
  await page.goto(`${BASE}/pdf-to-word`)
  await page.locator('input[type=file]').setInputFiles([{ name: 'skan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await scan.save()) }])
  await page.getByRole('button', { name: 'Word-ə çevir' }).click()
  r = await finish(120000)
  const docXml = await (await JSZip.loadAsync(r.bytes)).file('word/document.xml').async('string')
  check(/Azərbaycan/.test(docXml) && /Gəncə/.test(docXml), 'pdf→word: scanned page text recognised with OCR')

  // Create form: draw a text field, a checkbox and a dropdown
  const blank = await makePdf('blank', 1) // 400 × 500 pt
  await page.goto(`${BASE}/create-form`)
  await page.locator('input[type=file]').setInputFiles([blank])
  const formImg = page.locator('img[draggable=false]').first()
  await formImg.waitFor()
  const fb = await formImg.boundingBox()
  const fs = fb.width / 400
  const drawBox = async (x0, y0, x1, y1) => {
    await page.mouse.move(fb.x + x0 * fs, fb.y + y0 * fs); await page.mouse.down()
    await page.mouse.move(fb.x + x1 * fs, fb.y + y1 * fs, { steps: 5 }); await page.mouse.up()
  }
  await drawBox(40, 60, 260, 90)
  await page.getByLabel('Sahənin adı').fill('Ad Soyad')
  await page.getByRole('radio', { name: 'İşarə qutusu' }).check({ force: true })
  await drawBox(40, 120, 60, 140)
  await page.getByRole('radio', { name: 'Siyahı' }).check({ force: true })
  await drawBox(40, 170, 200, 195)
  await page.getByLabel('Seçimlər (vergüllə)').fill('Bakı, Gəncə')
  await page.getByRole('button', { name: 'Formu yarat və yüklə' }).click()
  r = await finish()
  const form = (await PDFDocument.load(r.bytes)).getForm()
  const made = form.getFields().map((f) => `${f.constructor.name}:${f.getName()}`)
  check(made.length === 3 && made[0] === 'PDFTextField:Ad Soyad' && made[1].startsWith('PDFCheckBox') && form.getDropdown(made[2].split(':')[1]).getOptions().join() === 'Bakı,Gəncə',
    `create form: text, checkbox and dropdown fields (${made.join(', ')})`)

  // Text → PDF: Markdown and CSV
  await page.goto(`${BASE}/text-to-pdf`)
  await page.locator('input[type=file]').setInputFiles([
    { name: 'qeyd.md', mimeType: 'text/markdown', buffer: Buffer.from('# Hesabat\n\n**Gəncə** şəhəri\n\n- bir\n- iki\n') },
    { name: 'siyahi.csv', mimeType: 'text/csv', buffer: Buffer.from('ad;şəhər\nAynur;Şəki\n') },
  ])
  await page.getByRole('button', { name: 'PDF-ə çevir' }).click()
  r = await finish()
  const textZip = await JSZip.loadAsync(r.bytes)
  const mdText = (await pdfText(await textZip.file('qeyd.pdf').async('uint8array'))).join(' ')
  const csvText = (await pdfText(await textZip.file('siyahi.pdf').async('uint8array'))).join(' ')
  check(/Hesabat/.test(mdText) && /Gəncə/.test(mdText) && !mdText.includes('**') && /Aynur/.test(csvText) && /Şəki/.test(csvText), `text→pdf: Markdown and CSV converted (${mdText.slice(0, 50)} | ${csvText.slice(0, 40)})`)

  // Create PDF: type a heading and a line, download
  await page.goto(`${BASE}/create-pdf`)
  await page.evaluate(() => localStorage.removeItem('pdfile-create-draft'))
  await page.reload()
  const ed = page.getByRole('textbox', { name: 'Sənədin mətni' })
  await ed.click()
  await page.keyboard.type('Məktub')
  await page.getByRole('button', { name: 'Başlıq', exact: true }).click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Hörmətli Aynur xanım')
  await page.getByRole('button', { name: 'PDF yarat və yüklə' }).click()
  r = await finish()
  const made2 = (await pdfText(r.bytes)).join(' ')
  check(r.name === 'Məktub.pdf' && /Hörmətli Aynur/.test(made2), `create pdf: typed text in the PDF (${r.name}: ${made2.slice(0, 60)})`)

  // PDF → HTML / EPUB / CSV, then the EPUB back to PDF
  const kitab = await makePdf('kitab', 2)
  const fromPdf = {}
  for (const [path, button, ext] of [['pdf-to-html', 'HTML-ə çevir', 'html'], ['pdf-to-epub', 'EPUB-a çevir', 'epub'], ['pdf-to-csv', 'CSV-yə çevir', 'csv']]) {
    await page.goto(`${BASE}/${path}`)
    await page.locator('input[type=file]').setInputFiles([kitab])
    await page.getByRole('button', { name: button }).click()
    r = await finish()
    fromPdf[ext] = r
  }
  const epubZip = await JSZip.loadAsync(fromPdf.epub.bytes)
  check(fromPdf.html.name === 'kitab.html' && fromPdf.html.bytes.toString('utf8').includes('page 2'), 'pdf→html: one HTML file with the text')
  check(fromPdf.epub.name === 'kitab.epub' && (await epubZip.file('OEBPS/page2.xhtml').async('string')).includes('page 2'), 'pdf→epub: EPUB with a chapter per page')
  check(fromPdf.csv.name === 'kitab.csv' && fromPdf.csv.bytes.toString('utf8').includes('page 1'), 'pdf→csv: CSV with the text')
  await page.goto(`${BASE}/epub-to-pdf`)
  await page.locator('input[type=file]').setInputFiles([{ name: 'kitab.epub', mimeType: 'application/epub+zip', buffer: fromPdf.epub.bytes }])
  await page.getByRole('button', { name: 'PDF-ə çevir' }).click()
  r = await finish()
  const back = await pdfText(r.bytes)
  check(back.length === 2 && back[1].includes('page 2'), `epub→pdf: chapters from new pages (${JSON.stringify(back)})`)

  // Workflow: page numbers, then a watermark, on two files
  await page.goto(`${BASE}/workflow`)
  await page.evaluate(() => localStorage.removeItem('pdfile-workflow'))
  await page.reload()
  await page.locator('input[type=file]').setInputFiles([await makePdf('wf1', 2), await makePdf('wf2', 1)])
  await page.getByLabel('Əlavə et').selectOption('pageNumbers')
  await page.getByRole('button', { name: 'Əlavə et', exact: true }).click()
  await page.getByLabel('Əlavə et').selectOption('watermark')
  await page.getByRole('button', { name: 'Əlavə et', exact: true }).click()
  await page.getByLabel('Su nişanının mətni').fill('NÜSXƏ')
  await page.getByRole('button', { name: 'İş axınını işə sal' }).click()
  r = await finish()
  const wfZip = await JSZip.loadAsync(r.bytes)
  const wf1 = (await pdfText(await wfZip.file('wf1-processed.pdf').async('uint8array'))).join(' | ')
  check(Object.keys(wfZip.files).length === 2 && /NÜSXƏ/.test(wf1) && /\b2\b/.test(wf1.split(' | ')[1]), `workflow: numbers and watermark on every file (${wf1})`)

  // How-tos: shown next to the upload box, hidden one by one, all back with the info button
  const howTo = page.getByRole('img', { name: 'Alətin necə işlədiyini göstərən animasiya' })
  const hide = page.getByRole('button', { name: 'Bir də göstərmə' })
  const shown = async (path) => { await page.goto(`${BASE}/${path}`); await page.locator('main h1').waitFor(); return howTo.isVisible() }
  check(await shown('merge') && await howTo.evaluate(async (img) => { await img.decode(); return img.naturalWidth === 960 }), 'how-to: the GIF loads on a tool page')
  await hide.click()
  check(!(await howTo.isVisible()) && !(await shown('merge')) && await shown('split'), 'how-to: "do not show again" survives a reload and hides only that tool')
  await shown('merge')
  const info = page.getByRole('button', { name: 'Bütün göstərişləri yenidən aç' })
  await info.click()
  check(await howTo.isVisible() && await shown('merge'), 'how-to: the info button brings them back')
  await page.locator('input[type=file]').setInputFiles([await makePdf('h1', 1)])
  await page.locator('aside').waitFor()
  check(!(await howTo.isVisible()), 'how-to: out of the way once a file is open')
  await info.click()
  check(await howTo.isVisible() && await page.locator('aside').isVisible(), 'how-to: the info button shows it over the open file, which stays')
  await shown('')
  await info.click()
  check(await howTo.isVisible(), 'how-to: the info button works on the home page')
}
