import { describe, expect, it } from 'vitest'
import { DOMParser } from '@xmldom/xmldom'
import { readEpub } from './read-epub'
import { writeEpub } from './ebook'
import JSZip from 'jszip'

const parser = new DOMParser() as unknown as { parseFromString(s: string, t: string): Document }

describe('readEpub', () => {
  it('reads our own EPUB back: chapters in order from new pages, pictures inlined', async () => {
    const epub = await writeEpub([
      { blocks: [{ kind: 'h1', text: 'Birinci fəsil' }, { kind: 'p', text: 'Salam' }] },
      { blocks: [{ kind: 'p', text: 'İkinci' }], image: { jpg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), width: 1, height: 1 } },
    ], 'Kitabım', 'az', (n) => `${n}`)
    const { html, title } = await readEpub(epub, parser)
    expect(title).toBe('Kitabım')
    expect(html.indexOf('Birinci fəsil')).toBeLessThan(html.indexOf('İkinci'))
    expect(html).toContain('<div style="page-break-before:always"></div>')
    expect(html).toContain('src="data:image/jpeg;base64,/9j/2Q=="')
  })

  it('opens self-closing XHTML tags, drops scripts, resolves ../ paths', async () => {
    const zip = new JSZip()
    zip.file('mimetype', 'application/epub+zip')
    zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>')
    zip.file('OPS/book.opf', '<package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>T</dc:title></metadata><manifest><item id="c" href="text/c.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c"/></spine></package>')
    zip.file('OPS/text/c.xhtml', '<html><body><a id="x"/><p>Mətn</p><script>alert(1)</script><img src="../img/p.png"/></body></html>')
    zip.file('OPS/img/p.png', new Uint8Array([137, 80, 78, 71]))
    const { html } = await readEpub(await zip.generateAsync({ type: 'uint8array' }), parser)
    expect(html).toContain('<a id="x"></a><p>Mətn</p>')
    expect(html).not.toContain('alert')
    expect(html).toContain('<img src="data:image/png;base64,iVBORw=="/>')
  })
})
