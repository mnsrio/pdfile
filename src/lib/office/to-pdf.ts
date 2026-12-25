import * as Comlink from 'comlink'
import { decodeHtml, type DocKind, type LoadedDoc } from './load'
import type { Orientation } from './sheets-flow'
import { A4, A4_LANDSCAPE, type FlowDoc } from '@/lib/flow/types'
import { facesUsed } from '@/lib/flow/faces'
import { loadFaces } from '@/lib/fonts'
import { runInWorker } from '@/lib/worker-client'

/** "Auto" keeps the document's own page; otherwise turn it to the chosen orientation. */
function withOrientation(flow: FlowDoc, orientation: Orientation): FlowDoc {
  const pg = flow.page
  if (pg && orientation !== 'auto' && (orientation === 'landscape') !== (pg.width > pg.height)) flow.page = { ...pg, width: pg.height, height: pg.width }
  return flow
}

async function toFlow(kind: Exclude<DocKind, 'pptx'>, bytes: Uint8Array, orientation: Orientation, title: string, old?: boolean, name = ''): Promise<{ flow: FlowDoc; skipped: number }> {
  if (kind === 'xlsx' && old) {
    const [{ readXls }, { sheetsToFlow }] = await Promise.all([import('@/lib/office/read-xls'), import('@/lib/office/sheets-flow')])
    const r = readXls(bytes)
    return { flow: sheetsToFlow(r.sheets, orientation, title), skipped: r.skipped }
  }
  if (kind === 'docx' && old) {
    const { readDoc } = await import('@/lib/office/read-doc')
    const r = readDoc(bytes)
    r.flow.title ??= title
    return { flow: withOrientation(r.flow, orientation), skipped: r.skipped }
  }
  if (kind === 'xlsx') {
    const [{ readXlsx }, { sheetsToFlow }, { imageFromBytes }] = await Promise.all([import('@/lib/office/read-xlsx'), import('@/lib/office/sheets-flow'), import('@/lib/flow/html')])
    return { flow: sheetsToFlow(await readXlsx(bytes, new DOMParser(), imageFromBytes), orientation, title), skipped: 0 }
  }
  if (kind === 'docx') {
    const [{ readDocx }, { imageFromBytes }] = await Promise.all([import('@/lib/office/read-docx'), import('@/lib/flow/html')])
    const r = await readDocx(bytes, new DOMParser(), imageFromBytes)
    r.flow.title ??= title
    return { flow: withOrientation(r.flow, orientation), skipped: r.skipped }
  }
  const { htmlToFlow } = await import('@/lib/flow/html')
  let html = kind === 'epub' ? '' : decodeHtml(bytes)
  let wide = false
  if (kind === 'epub') html = (await (await import('@/lib/office/read-epub')).readEpub(bytes, new DOMParser())).html
  if (kind === 'text') {
    const { textToHtml, textKindOf, parseCsv } = await import('@/lib/text/to-html')
    const tk = textKindOf(name)
    // Strip a UTF-8 BOM; decodeHtml only looks for <meta charset>.
    html = textToHtml(html.replace(/^\uFEFF/, ''), tk, title)
    wide = tk === 'csv' && (parseCsv(new TextDecoder().decode(bytes).split(/\r?\n/, 1)[0] ?? '')[0]?.length ?? 0) > 6
  }
  const flow = await htmlToFlow(html)
  flow.title ??= title
  flow.page = orientation === 'landscape' || (orientation === 'auto' && wide) ? A4_LANDSCAPE : A4
  return { flow, skipped: 0 }
}

/** Convert one document. `skipped` counts items of old-format files that could not be drawn. */
export async function docToPdf(f: LoadedDoc, orientation: Orientation, signal?: AbortSignal, step: (p: number) => void = () => {}): Promise<{ data: Uint8Array; skipped: number }> {
  const title = f.file.name.replace(/\.[^.]+$/, '')
  if (f.kind === 'pptx') {
    const { imageFromBytes } = await import('@/lib/flow/html')
    const r = f.old
      ? await (await import('./read-ppt')).readPpt(f.bytes, imageFromBytes)
      : await (await import('./read-pptx')).readPptx(f.bytes, new DOMParser(), imageFromBytes)
    r.deck.title ??= title
    step(0.3)
    const { deckFaces } = await import('@/lib/flow/slides-faces')
    const faces = await loadFaces(deckFaces(r.deck))
    return { data: await runInWorker((api) => api.slidesPdf(r.deck, faces, Comlink.proxy((p: number) => step(0.3 + 0.7 * p))), signal), skipped: r.skipped }
  }
  const { flow, skipped } = await toFlow(f.kind, f.bytes, orientation, title, f.old, f.file.name)
  step(0.4)
  const faces = await loadFaces(facesUsed(flow))
  return { data: await runInWorker((api) => api.layoutPdf(flow, faces), signal), skipped }
}
