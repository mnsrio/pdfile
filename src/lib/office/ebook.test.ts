import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { writeCsv, writeEpub, writeHtml } from './ebook'

const pages = [
  { blocks: [{ kind: 'h1' as const, text: 'Giriş' }, { kind: 'p' as const, text: 'Mətn <1>' }, { kind: 'li' as const, text: 'bir' }, { kind: 'li' as const, text: 'iki' }] },
  { blocks: [], image: { jpg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), width: 10, height: 10 } },
]
const label = (n: number) => `Səhifə ${n}`

describe('ebook writers', () => {
  it('writes one HTML file with lists grouped and pictures inlined', () => {
    const html = new TextDecoder().decode(writeHtml(pages, 'Kitab', 'az', label))
    expect(html).toContain('<h1>Giriş</h1>\n<p>Mətn &lt;1&gt;</p>\n<ul>\n<li>bir</li>\n<li>iki</li>\n</ul>')
    expect(html).toContain('src="data:image/jpeg;base64,/9j/2Q=="')
    expect(html).toContain('<title>Kitab</title>')
  })

  it('writes a valid EPUB layout: stored mimetype first, OPF spine, nav from headings', async () => {
    const bytes = await writeEpub(pages, 'Kitab', 'az', label)
    expect(new TextDecoder().decode(bytes.subarray(30, 38))).toBe('mimetype') // first local file header
    const zip = await JSZip.loadAsync(bytes)
    expect(await zip.file('mimetype')!.async('string')).toBe('application/epub+zip')
    const opf = await zip.file('OEBPS/content.opf')!.async('string')
    expect(opf).toContain('<itemref idref="p1"/><itemref idref="p2"/>')
    expect(opf).toContain('href="img/page2.jpg"')
    expect(await zip.file('OEBPS/nav.xhtml')!.async('string')).toContain('<a href="page1.xhtml">Giriş</a>')
    expect(await zip.file('OEBPS/page2.xhtml')!.async('string')).toContain('<img src="img/page2.jpg"')
  })

  it('writes CSV with quoting, a BOM and a blank row between pages', () => {
    const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(writeCsv([[['ad', 'məbləğ'], ['Əli, Vəli', 12.5]], [['say "3"']]]))
    expect(csv).toBe('﻿ad,məbləğ\r\n"Əli, Vəli",12.5\r\n\r\n"say ""3"""\r\n')
  })
})
