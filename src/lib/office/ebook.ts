import JSZip from 'jszip'
import type { Block } from '@/lib/text/layout'
import type { Cell } from '@/lib/text/table'
import type { DocxPage } from './docx'
import { esc } from './xml'

const b64 = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** A page's blocks as HTML: headings, paragraphs and runs of bullets as one list. */
function blocksHtml(blocks: Block[]): string {
  const out: string[] = []
  let list = false
  for (const b of blocks) {
    if (b.kind === 'li' !== list) { out.push(list ? '</ul>' : '<ul>'); list = !list }
    out.push(`<${b.kind}>${esc(b.text)}</${b.kind}>`)
  }
  if (list) out.push('</ul>')
  return out.join('\n')
}

const pageHtml = (p: DocxPage, src: string | undefined, alt: string) =>
  (src ? `<p><img src="${src}" alt="${esc(alt)}" style="max-width:100%"/></p>\n` : '') + blocksHtml(p.blocks)

/** One self-contained HTML file (page pictures inlined), readable in any browser. */
export function writeHtml(pages: DocxPage[], title: string, lang: string, pageLabel: (n: number) => string): Uint8Array {
  const body = pages.map((p, i) =>
    `<section id="page-${i + 1}">\n${pageHtml(p, p.image && `data:image/jpeg;base64,${b64(p.image.jpg)}`, pageLabel(i + 1))}\n</section>`).join('\n<hr/>\n')
  return new TextEncoder().encode(`<!DOCTYPE html>
<html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>body{max-width:46rem;margin:2rem auto;padding:0 1rem;font:1.05rem/1.6 system-ui,sans-serif;color:#222}hr{border:0;border-top:1px solid #ddd;margin:2rem 0}h1,h2{line-height:1.25}</style>
</head><body>
${body}
</body></html>
`)
}

/** An EPUB 3 book: one chapter per PDF page, the table of contents from the headings. */
export async function writeEpub(pages: DocxPage[], title: string, lang: string, pageLabel: (n: number) => string): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' }) // must be first and uncompressed
  zip.file('META-INF/container.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
  const manifest: string[] = ['<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>']
  const spine: string[] = []
  const toc: string[] = []
  pages.forEach((p, i) => {
    const n = i + 1
    if (p.image) {
      zip.file(`OEBPS/img/page${n}.jpg`, p.image.jpg)
      manifest.push(`<item id="img${n}" href="img/page${n}.jpg" media-type="image/jpeg"/>`)
    }
    zip.file(`OEBPS/page${n}.xhtml`, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${esc(lang)}"><head><title>${esc(pageLabel(n))}</title></head><body>\n${pageHtml(p, p.image && `img/page${n}.jpg`, pageLabel(n))}\n</body></html>`)
    manifest.push(`<item id="p${n}" href="page${n}.xhtml" media-type="application/xhtml+xml"/>`)
    spine.push(`<itemref idref="p${n}"/>`)
    const heads = p.blocks.filter((b) => b.kind === 'h1')
    if (heads.length) heads.forEach((h) => toc.push(`<li><a href="page${n}.xhtml">${esc(h.text)}</a></li>`))
    else if (i === 0) toc.push(`<li><a href="page1.xhtml">${esc(title)}</a></li>`)
  })
  zip.file('OEBPS/nav.xhtml', `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${esc(lang)}"><head><title>${esc(title)}</title></head><body><nav epub:type="toc"><ol>${toc.join('')}</ol></nav></body></html>`)
  const id = `urn:uuid:${crypto.randomUUID()}`
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${esc(lang)}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${id}</dc:identifier><dc:title>${esc(title)}</dc:title><dc:language>${esc(lang)}</dc:language><meta property="dcterms:modified">${modified}</meta></metadata>
<manifest>${manifest.join('')}</manifest>
<spine>${spine.join('')}</spine>
</package>`)
  return zip.generateAsync({ type: 'uint8array', mimeType: 'application/epub+zip' })
}

/** CSV (RFC 4180, UTF-8 with BOM so Excel reads the letters right); a blank row between pages. */
export function writeCsv(grids: Cell[][][]): Uint8Array {
  const cell = (c: Cell) => { const s = String(c); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const rows = grids.flatMap((g, i) => (i && g.length ? [[], ...g] : g))
  return new TextEncoder().encode('﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n')
}
