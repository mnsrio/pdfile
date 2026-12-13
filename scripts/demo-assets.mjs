// Sample files for the README screenshots (scripts/screenshots.mjs). All content is made up.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PDFDocument, PDFName, PDFHexString, StandardFonts, rgb } from 'pdf-lib'
import JSZip from 'jszip'
import PptxGenJS from 'pptxgenjs'

const A4 = [595, 842]
const ACCENT = rgb(0.86, 0.15, 0.2)
const INK = rgb(0.12, 0.13, 0.16)
const GREY = rgb(0.42, 0.45, 0.5)

const PARAS = [
  'Northwind Studio designs calm, useful software for small teams. This year we shipped four products, opened a second office and doubled the number of customers who pay for our tools every month.',
  'Most of the growth came from word of mouth. Customers told us they stayed because the products are fast, respect their privacy and do one job well. We kept the team small and spent the money on quality.',
  'In the second half of the year we moved every product to the browser. Files are now processed on the user’s own device, which made the tools faster and removed the need to store customer documents on our servers.',
  'Next year we will focus on accessibility, offline use and better support for right-to-left languages. We also plan to publish the source code of our document tools under an open licence.',
]

function wrap(text, font, size, width) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) > width && line) { lines.push(line); line = word } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function paragraph(page, text, font, { x = 60, y, size = 11, width = 475, color = INK, lead = 1.5 }) {
  for (const l of wrap(text, font, size, width)) { page.drawText(l, { x, y, size, font, color }); y -= size * lead }
  return y - size * 0.6
}

function addOutline(doc, items) {
  const ctx = doc.context
  const root = ctx.nextRef()
  const refs = items.map(() => ctx.nextRef())
  items.forEach(([title, p], i) => {
    const d = { Title: PDFHexString.fromText(title), Parent: root, Dest: [doc.getPage(p).ref, 'XYZ', null, null, null] }
    if (i > 0) d.Prev = refs[i - 1]
    if (i < refs.length - 1) d.Next = refs[i + 1]
    ctx.assign(refs[i], ctx.obj(d))
  })
  ctx.assign(root, ctx.obj({ Type: 'Outlines', First: refs[0], Last: refs[refs.length - 1], Count: refs.length }))
  doc.catalog.set(PDFName.of('Outlines'), root)
}

/** Six-page annual report. `v2` changes some figures and a sentence (for Compare). */
async function report(images, { v2 = false } = {}) {
  const doc = await PDFDocument.create()
  const reg = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const photo = await doc.embedJpg(images.landscape)
  const header = (page, n, title) => {
    page.drawRectangle({ x: 0, y: A4[1] - 8, width: A4[0], height: 8, color: ACCENT })
    page.drawText('Northwind Studio — Annual Report 2026', { x: 60, y: A4[1] - 40, size: 9, font: reg, color: GREY })
    page.drawText(String(n), { x: A4[0] - 70, y: 40, size: 9, font: reg, color: GREY })
    page.drawText(title, { x: 60, y: A4[1] - 100, size: 24, font: bold, color: INK })
  }

  // 1. Cover
  let p = doc.addPage(A4)
  p.drawRectangle({ x: 0, y: 0, width: A4[0], height: A4[1], color: rgb(0.98, 0.97, 0.96) })
  p.drawImage(photo, { x: 0, y: 420, width: A4[0], height: 422 })
  p.drawRectangle({ x: 60, y: 300, width: 60, height: 6, color: ACCENT })
  p.drawText('Annual Report 2026', { x: 60, y: 250, size: 36, font: bold, color: INK })
  p.drawText('Northwind Studio', { x: 60, y: 215, size: 18, font: reg, color: GREY })
  p.drawText('Calm software for small teams', { x: 60, y: 120, size: 12, font: reg, color: GREY })

  // 2. Letter
  p = doc.addPage(A4)
  header(p, 2, 'A letter from the founders')
  let y = 690
  for (const t of PARAS) y = paragraph(p, t, reg, { y })
  y = paragraph(p, v2 ? 'Thank you for a remarkable year. — Maria and Tom' : 'Thank you for an extraordinary year. — Maria and Tom', bold, { y })

  // 3. Chart
  p = doc.addPage(A4)
  header(p, 3, 'Revenue by quarter')
  y = paragraph(p, 'Revenue grew in every quarter. The fourth quarter was the strongest because of the new browser versions of our tools.', reg, { y: 690 })
  const values = v2 ? [42, 55, 61, 84] : [42, 55, 63, 80]
  const base = 300
  p.drawLine({ start: { x: 80, y: base }, end: { x: 520, y: base }, thickness: 1, color: GREY })
  values.forEach((v, i) => {
    const x = 110 + i * 105
    p.drawRectangle({ x, y: base, width: 60, height: v * 3.4, color: i === 3 ? ACCENT : rgb(0.95, 0.6, 0.62) })
    p.drawText(`$${v}k`, { x: x + 12, y: base + v * 3.4 + 10, size: 12, font: bold, color: INK })
    p.drawText(`Q${i + 1}`, { x: x + 22, y: base - 22, size: 11, font: reg, color: GREY })
  })

  // 4. Table
  p = doc.addPage(A4)
  header(p, 4, 'Products')
  const rows = [['Product', 'Launched', 'Customers', 'Rating'], ['Ledger', 'March', '1,240', '4.8'], ['Notes', 'May', '3,905', '4.7'], ['Planner', 'August', '2,118', '4.6'], ['Files', 'October', v2 ? '5,630' : '5,402', '4.9']]
  rows.forEach((r, i) => {
    const ry = 650 - i * 34
    if (i === 0) p.drawRectangle({ x: 60, y: ry - 10, width: 475, height: 30, color: rgb(0.96, 0.92, 0.92) })
    else p.drawLine({ start: { x: 60, y: ry - 10 }, end: { x: 535, y: ry - 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.87) })
    r.forEach((c, j) => p.drawText(c, { x: 70 + j * 120, y: ry, size: 11, font: i === 0 ? bold : reg, color: INK }))
  })
  paragraph(p, 'Files, our document toolkit, became the most used product within two months of its launch.', reg, { y: 440 })

  // 5. Team
  p = doc.addPage(A4)
  header(p, 5, 'Team and offices')
  y = paragraph(p, 'We are 14 people in two offices. Everyone works four days a week, and the whole team meets in person twice a year.', reg, { y: 690 })
  p.drawImage(await doc.embedJpg(images.sunset), { x: 60, y: y - 260, width: 475, height: 250 })

  // 6. Contacts (sample personal data for Redact)
  p = doc.addPage(A4)
  header(p, 6, 'Contacts')
  y = 690
  for (const [k, v] of [['Investor relations', 'Maria Lopez'], ['Email', 'maria.lopez@example.com'], ['Phone', '+1 (555) 014-2398'], ['Bank (IBAN)', 'GB82 WEST 1234 5698 7654 32'], ['Corporate card', '4111 1111 1111 1111']]) {
    p.drawText(k, { x: 60, y, size: 11, font: bold, color: GREY })
    p.drawText(v, { x: 220, y, size: 11, font: reg, color: INK })
    y -= 30
  }

  addOutline(doc, [['Cover', 0], ['Letter', 1], ['Revenue', 2], ['Products', 3], ['Team', 4], ['Contacts', 5]])
  doc.setTitle('Annual Report 2026')
  doc.setAuthor('Maria Lopez')
  doc.setSubject('Northwind Studio annual report')
  doc.setKeywords(['report', '2026', 'internal'])
  doc.setCreator('Northwind Docs 3.2')
  return Buffer.from(await doc.save({ updateFieldAppearances: false }))
}

/** One-page registration form with fillable fields. */
async function form() {
  const doc = await PDFDocument.create()
  const reg = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const p = doc.addPage(A4)
  p.drawRectangle({ x: 0, y: A4[1] - 8, width: A4[0], height: 8, color: ACCENT })
  p.drawText('Workshop registration', { x: 60, y: 740, size: 24, font: bold, color: INK })
  p.drawText('Please fill in the form and send it back before 15 January.', { x: 60, y: 712, size: 11, font: reg, color: GREY })
  const f = doc.getForm()
  let y = 650
  for (const [label, name, value] of [['Full name', 'name', 'Alex Morgan'], ['Email', 'email', ''], ['Company', 'company', 'Northwind Studio']]) {
    p.drawText(label, { x: 60, y: y + 26, size: 10, font: bold, color: GREY })
    const t = f.createTextField(name)
    if (value) t.setText(value)
    t.addToPage(p, { x: 60, y, width: 475, height: 22, font: reg })
    y -= 60
  }
  p.drawText('Workshop', { x: 60, y: y + 26, size: 10, font: bold, color: GREY })
  const dd = f.createDropdown('workshop')
  dd.addOptions(['Design basics', 'Accessible PDFs', 'Automation'])
  dd.select('Accessible PDFs')
  dd.addToPage(p, { x: 60, y, width: 230, height: 22, font: reg })
  y -= 50
  for (const [label, name] of [['I need a vegetarian lunch', 'lunch'], ['Send me the newsletter', 'news']]) {
    f.createCheckBox(name).addToPage(p, { x: 60, y, width: 14, height: 14 })
    p.drawText(label, { x: 84, y: y + 3, size: 11, font: reg, color: INK })
    y -= 28
  }
  f.updateFieldAppearances(reg)
  return Buffer.from(await doc.save())
}

/** A PDF made of page photos, with no text layer (for OCR). */
async function scanned(images) {
  const doc = await PDFDocument.create()
  const img = await doc.embedJpg(images.scan)
  doc.addPage(A4).drawImage(img, { x: 0, y: 0, width: A4[0], height: A4[1] })
  return Buffer.from(await doc.save())
}

async function epub() {
  const zip = new JSZip()
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })
  zip.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
  const chapters = [['The Lighthouse', 'The lighthouse stood at the end of a long stone pier. Every night its keeper climbed one hundred and twelve steps to light the lamp, and every morning he wrote one line in a thin blue notebook.'], ['The Notebook', 'Years later his granddaughter found the notebook in a drawer. Each line described the sea: calm, grey, silver, wild. Read together, they told the story of a whole life.']]
  chapters.forEach(([t, body], i) => zip.file(`OEBPS/ch${i + 1}.xhtml`, `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${t}</title></head><body><h1>${t}</h1><p>${body}</p><p>${body}</p></body></html>`))
  zip.file('OEBPS/book.opf', `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">lighthouse</dc:identifier><dc:title>The Lighthouse Keeper</dc:title><dc:language>en</dc:language></metadata><manifest>${chapters.map((_, i) => `<item id="c${i}" href="ch${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${chapters.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`)
  return zip.generateAsync({ type: 'nodebuffer' })
}

const MARKDOWN = `# Meeting notes

**Date:** 12 December 2026 · **Team:** Product

## Decisions

1. Ship the browser version of *Files* in January.
2. Keep every document on the user's device.
3. Publish the source code under the MIT licence.

## Next steps

| Owner | Task | Due |
|---|---|---|
| Maria | Release notes | 8 Jan |
| Tom | Accessibility review | 15 Jan |

> Small, fast and private beats big and clever.
`

const HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Spring newsletter</title>
<style>body{font-family:sans-serif;color:#222} h1{color:#d92633} .box{background:#fbeaea;padding:12px;border-radius:8px}</style></head>
<body><h1>Spring newsletter</h1><p>Hello from <b>Northwind Studio</b>! Here is what changed this season.</p>
<div class="box"><p>Our document tools now run completely in your browser.</p></div>
<h2>New features</h2><ul><li>Workflows: run several tools in one go</li><li>Automatic redaction of emails and phone numbers</li><li>EPUB to PDF and back</li></ul>
<table border="1" cellpadding="6"><tr><th>Tool</th><th>Speed</th></tr><tr><td>Merge</td><td>2× faster</td></tr><tr><td>Compress</td><td>3× faster</td></tr></table></body></html>`

/** A short Word proposal: headings, styled runs, a list and a table. */
async function docx() {
  const run = (t, p = '') => `<w:r><w:rPr>${p}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`
  const para = (runs, pPr = '') => `<w:p><w:pPr>${pPr}<w:spacing w:after="160"/></w:pPr>${runs}</w:p>`
  const h = (t, sz) => para(run(t, `<w:b/><w:color w:val="1F2937"/><w:sz w:val="${sz}"/>`))
  const cell = (t, head) => `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:fill="F6E4E5"/>' : ''}</w:tcPr>${para(run(t, head ? '<w:b/>' : ''))}</w:tc>`
  const row = (cells, head) => `<w:tr>${cells.map((c) => cell(c, head)).join('')}</w:tr>`
  const border = '<w:top w:val="single" w:sz="4" w:color="D4D4D8"/><w:bottom w:val="single" w:sz="4" w:color="D4D4D8"/><w:insideH w:val="single" w:sz="4" w:color="D4D4D8"/>'
  const body = [
    para(run('PROPOSAL', '<w:b/><w:color w:val="DC2626"/><w:sz w:val="20"/>')),
    h('A new website for Riverside Bakery', 48),
    para(run('Prepared by Northwind Studio · 12 December 2026', '<w:i/><w:color w:val="6B7280"/>')),
    h('The goal', 30),
    para(run('Riverside Bakery wants customers to ') + run('order cakes online', '<w:b/>') + run(' and pick them up the same day. Today every order is taken by phone, which keeps the team busy during the morning rush.')),
    h('What we will build', 30),
    ...['A menu with photos and prices', 'Online ordering with pickup times', 'A simple page for the team to manage orders'].map((t) => para(run(t), '<w:ind w:left="360"/>').replace('<w:r>', '<w:r><w:t xml:space="preserve">•  </w:t></w:r><w:r>')),
    h('Timeline and cost', 30),
    `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${border}</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="3000"/><w:gridCol w:w="3000"/><w:gridCol w:w="3000"/></w:tblGrid>${row(['Phase', 'Weeks', 'Cost'], true)}${row(['Design', '2', '$2,400'])}${row(['Build', '4', '$6,800'])}${row(['Launch and training', '1', '$900'])}</w:tbl>`,
    para(''),
    para(run('We look forward to working with you.', '<w:color w:val="374151"/>')),
  ].join('')
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer' })
}

/** A three-slide pitch deck. */
async function pptx() {
  const deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  let s = deck.addSlide()
  s.background = { color: 'FDF2F2' }
  s.addShape('rect', { x: 0, y: 0, w: 0.35, h: 7.5, fill: { color: 'DC2626' } })
  s.addText('Files by Northwind', { x: 0.9, y: 2.4, w: 11, h: 1.2, fontSize: 48, bold: true, color: '1F2937' })
  s.addText('PDF tools that never upload your documents', { x: 0.9, y: 3.6, w: 11, h: 0.8, fontSize: 24, color: '6B7280' })
  s = deck.addSlide()
  s.addText('Why people switch', { x: 0.6, y: 0.4, w: 12, h: 0.9, fontSize: 34, bold: true, color: '1F2937' })
  s.addText([{ text: 'Private: files stay on the device', options: { bullet: true } }, { text: 'Fast: no upload, no waiting', options: { bullet: true } }, { text: 'Free: no account, no limits', options: { bullet: true } }], { x: 0.8, y: 1.6, w: 6, h: 3, fontSize: 22, color: '374151' })
  s.addChart('bar', [{ name: 'Users (k)', labels: ['Q1', 'Q2', 'Q3', 'Q4'], values: [12, 19, 31, 48] }], { x: 7, y: 1.5, w: 5.6, h: 4.5, chartColors: ['DC2626'], showValue: true })
  s = deck.addSlide()
  s.background = { color: '1F2937' }
  s.addText('Thank you', { x: 0.6, y: 2.8, w: 12, h: 1.2, fontSize: 54, bold: true, color: 'FFFFFF', align: 'center' })
  return Buffer.from(await deck.write({ outputType: 'arraybuffer' }))
}

/** Photo-like images drawn with ImageMagick. */
function images(dir) {
  const out = (n) => join(dir, n)
  execFileSync('convert', ['-size', '1200x800', 'gradient:#fbd3a8-#f06a6a', '-fill', '#fff3c4', '-draw', 'circle 860,330 860,240',
    '-fill', '#7a3b57', '-draw', 'polygon 0,800 0,560 220,420 420,560 640,380 900,560 1200,450 1200,800',
    '-fill', '#4a2240', '-draw', 'polygon 0,800 0,660 300,560 560,690 820,600 1200,700 1200,800', '-quality', '85', out('sunset.jpg')])
  execFileSync('convert', ['-size', '1200x800', 'gradient:#a9d8f5-#e9f6fb', '-fill', '#ffffff', '-draw', 'ellipse 300,200 120,40 0,360', '-draw', 'ellipse 820,140 160,45 0,360',
    '-fill', '#6f9f6a', '-draw', 'polygon 0,800 0,520 260,380 520,520 760,340 1200,560 1200,800',
    '-fill', '#3f6f4f', '-draw', 'polygon 0,800 0,640 380,540 700,650 1000,560 1200,620 1200,800', '-quality', '85', out('landscape.jpg')])
  // A slightly tilted, noisy "photo" of a printed page.
  execFileSync('convert', ['-size', '1240x1754', 'xc:#fbfaf6', '-font', 'DejaVu-Serif', '-fill', '#222', '-pointsize', '52', '-annotate', '+120+220', 'Delivery note',
    '-pointsize', '30', '-annotate', '+120+330', 'Order number: 2026-0418\nDate: 9 December 2026\nCustomer: Alex Morgan\n\nItems delivered:\n  2 x Oak desk\n  4 x Office chair\n  1 x Bookshelf\n\nReceived in good condition.\nThank you for your order!',
    '-rotate', '1.2', '-attenuate', '0.25', '+noise', 'Gaussian', '-gravity', 'center', '-crop', '1240x1754+0+0', '+repage', '-quality', '80', out('scan.jpg')])
  return { landscape: readFileSync(out('landscape.jpg')), sunset: readFileSync(out('sunset.jpg')), scan: readFileSync(out('scan.jpg')) }
}

export async function demoFiles(dir) {
  const img = images(dir)
  const pdf = (name, buffer) => ({ name, mimeType: 'application/pdf', buffer })
  const fx = (n, name, mimeType) => ({ name, mimeType, buffer: readFileSync(`src/test/fixtures/${n}`) })
  return {
    report: pdf('annual-report.pdf', await report(img)),
    reportV2: pdf('annual-report-v2.pdf', await report(img, { v2: true })),
    form: pdf('registration-form.pdf', await form()),
    scanned: pdf('delivery-note-scan.pdf', await scanned(img)),
    landscape: { name: 'landscape.jpg', mimeType: 'image/jpeg', buffer: img.landscape },
    sunset: { name: 'sunset.jpg', mimeType: 'image/jpeg', buffer: img.sunset },
    scanPhoto: { name: 'delivery-note.jpg', mimeType: 'image/jpeg', buffer: img.scan },
    epub: { name: 'the-lighthouse-keeper.epub', mimeType: 'application/epub+zip', buffer: await epub() },
    markdown: { name: 'meeting-notes.md', mimeType: 'text/markdown', buffer: Buffer.from(MARKDOWN) },
    html: { name: 'newsletter.html', mimeType: 'text/html', buffer: Buffer.from(HTML) },
    docx: { name: 'proposal.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: await docx() },
    xlsx: fx('charts.xlsx', 'sales.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
    pptx: { name: 'pitch-deck.pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', buffer: await pptx() },
  }
}
