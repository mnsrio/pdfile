import { PDFDocument, degrees, type PDFPage } from 'pdf-lib'
import { loadPdf } from './load'
import { PdfError } from './errors'
import type { PageRange } from './ranges'

export type Rotation = 0 | 90 | 180 | 270
export type PageOp = { source: number | 'blank'; rotation: Rotation }
/** `file`: index of the document the page comes from. */
export type MergeOp = PageOp & { file: number }

const A4: [number, number] = [595, 842]
const save = (doc: PDFDocument) => doc.save()

async function copyInto(target: PDFDocument, src: PDFDocument, indices: number[]) {
  const pages = await target.copyPages(src, indices)
  pages.forEach((p) => target.addPage(p))
}

export async function splitPdf(bytes: Uint8Array, ranges: PageRange[]): Promise<Uint8Array[]> {
  const src = await loadPdf(bytes)
  const results: Uint8Array[] = []
  for (const r of ranges) {
    const out = await PDFDocument.create()
    await copyInto(out, src, Array.from({ length: r.end - r.start + 1 }, (_, i) => r.start + i))
    results.push(await save(out))
  }
  return results
}

/** Build one document from pages of several, in the order of `ops`. */
export async function mergePages(files: Uint8Array[], ops: MergeOp[]): Promise<Uint8Array> {
  if (ops.length === 0) throw new PdfError('empty', 'Result would have no pages')
  const out = await PDFDocument.create()
  // One copyPages call per file, so its pages keep sharing fonts and images.
  const copied: PDFPage[][] = []
  for (const [i, bytes] of files.entries()) {
    const sources = ops.flatMap((o) => (o.file !== i || o.source === 'blank' ? [] : [o.source]))
    copied.push(sources.length ? await out.copyPages(await loadPdf(bytes), sources) : [])
  }
  let lastSize: [number, number] = A4
  for (const op of ops) {
    const page = op.source === 'blank' ? out.addPage(lastSize) : out.addPage(copied[op.file].shift()!)
    const { width, height } = page.getSize()
    lastSize = [width, height]
    page.setRotation(degrees((page.getRotation().angle + op.rotation) % 360))
  }
  return save(out)
}

export const organizePdf = (bytes: Uint8Array, ops: PageOp[]) => mergePages([bytes], ops.map((o) => ({ ...o, file: 0 })))

/**
 * Interleave two documents: a1, b1, a2, b2, … Extra pages of the longer one go at the end.
 * `reverseSecond` reads b from the back (a stack of back sides scanned in reverse order).
 */
export async function alternatePdfs(a: Uint8Array, b: Uint8Array, reverseSecond = false): Promise<Uint8Array> {
  const [da, db] = [await loadPdf(a), await loadPdf(b)]
  const out = await PDFDocument.create()
  const ia = da.getPageIndices()
  const ib = db.getPageIndices()
  if (reverseSecond) ib.reverse()
  const pa = await out.copyPages(da, ia)
  const pb = await out.copyPages(db, ib)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if (i < pa.length) out.addPage(pa[i])
    if (i < pb.length) out.addPage(pb[i])
  }
  return save(out)
}
