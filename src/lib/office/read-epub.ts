import JSZip from 'jszip'

type Parser = { parseFromString(s: string, type: string): Document }

const VOID = /^(br|img|hr|meta|link|input|col|area|base|wbr|source)$/i
const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' }

/** Resolve `href` against the folder of `from` (zip paths, no leading slash). */
function resolve(from: string, href: string): string {
  const parts = from.split('/').slice(0, -1)
  for (const seg of decodeURIComponent(href.split('#')[0]).split('/')) {
    if (seg === '..') parts.pop()
    else if (seg && seg !== '.') parts.push(seg)
  }
  return parts.join('/')
}

const b64 = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export class EpubError extends Error {}

/**
 * Read an EPUB (2 or 3) into one HTML document for the HTML → PDF layout: the spine's
 * chapters in order, each from a new page, with pictures from the book inlined.
 * Scripts and remote resources are dropped; DRM-protected books cannot be read.
 */
export async function readEpub(bytes: Uint8Array, parser: Parser): Promise<{ html: string; title?: string }> {
  let zip: JSZip
  try { zip = await JSZip.loadAsync(bytes) } catch { throw new EpubError('not a zip') }
  // Font obfuscation also lists files in encryption.xml; refuse only encrypted chapters (DRM).
  const enc = await zip.file('META-INF/encryption.xml')?.async('string')
  if (enc && /<(\w+:)?CipherReference[^>]+URI="[^"]+\.(x?html?|xml)"/i.test(enc)) throw new EpubError('encrypted')
  const container = await zip.file('META-INF/container.xml')?.async('string')
  const opfPath = container && /full-path="([^"]+)"/.exec(container)?.[1]
  const opfText = opfPath && await zip.file(opfPath)?.async('string')
  if (!opfPath || !opfText) throw new EpubError('no package')
  const opf = parser.parseFromString(opfText, 'application/xml')
  const items = new Map<string, { href: string; type: string }>()
  for (const it of Array.from(opf.getElementsByTagName('item'))) {
    items.set(it.getAttribute('id') ?? '', { href: resolve(opfPath, it.getAttribute('href') ?? ''), type: it.getAttribute('media-type') ?? '' })
  }
  const title = opf.getElementsByTagName('dc:title')[0]?.textContent?.trim() || undefined
  const chapters: string[] = []
  for (const ref of Array.from(opf.getElementsByTagName('itemref'))) {
    const item = items.get(ref.getAttribute('idref') ?? '')
    if (!item || !/html/.test(item.type)) continue
    const src = await zip.file(item.href)?.async('string')
    if (!src) continue
    let body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(src)?.[1] ?? ''
    body = body
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      // XHTML self-closing tags (<a id="x"/>, <p/>) would swallow what follows in an HTML parser.
      .replace(/<([a-z][\w:-]*)([^<>]*?)\/>/gi, (m, tag: string, attrs: string) => (VOID.test(tag) ? m : `<${tag}${attrs}></${tag}>`))
    // Pictures: <img src> and SVG <image xlink:href> pointing into the book become data: URIs.
    const pics = [...body.matchAll(/(<img\b[^>]*?\bsrc|<image\b[^>]*?\bxlink:href|<image\b[^>]*?\bhref)\s*=\s*"([^"]+)"/gi)]
    for (const [whole, head, href] of pics) {
      if (/^(data|https?):/i.test(href)) continue
      const path = resolve(item.href, href)
      const file = zip.file(path)
      const mime = MIME[path.split('.').pop()?.toLowerCase() ?? '']
      if (!file || !mime) continue
      const uri = `data:${mime};base64,${b64(await file.async('uint8array'))}`
      body = body.replace(whole, `${head.replace(/<image\b/i, '<img').replace(/xlink:href|href$/i, 'src')}="${uri}"`)
    }
    chapters.push(body)
  }
  if (!chapters.length) throw new EpubError('empty')
  const html = chapters.map((c, i) => (i ? `<div style="page-break-before:always"></div>${c}` : c)).join('\n')
  return { html: `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${(title ?? '').replace(/</g, '&lt;')}</title></head><body>${html}</body></html>`, title }
}
