import type { LoadedPdf } from './files'
import type { VisualRect } from './pdf/geometry'
import type { Progress } from '@/hooks/useJob'
import { renderPageCanvas } from './render'
import { pageSize } from './pdfjs'
import { fracAt, textRuns, type TextHit } from './text/search'

export type Cover = 'dark' | 'light'
export type CoveredText = TextHit & { cover: Cover }

/**
 * Is this patch of rendered pixels (RGBA) one flat colour? Visible text always leaves glyph
 * edges; a box drawn on top leaves none. Returns the cover colour, or null when text shows.
 */
export function coverOf(rgba: Uint8ClampedArray): Cover | null {
  const n = rgba.length / 4
  if (n < 4) return null
  let sum = 0, sq = 0
  for (let i = 0; i < rgba.length; i += 4) {
    const l = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
    sum += l; sq += l * l
  }
  const mean = sum / n
  const sd = Math.sqrt(Math.max(0, sq / n - mean * mean))
  return sd < 6 ? (mean < 128 ? 'dark' : 'light') : null
}

/** Stretches along x (or y, for vertical text) where the patch is one flat colour. */
export function flatStretches(rgba: Uint8ClampedArray, w: number, h: number, vertical = false): { from: number; to: number; cover: Cover }[] {
  const [length, across] = vertical ? [h, w] : [w, h]
  const out: { from: number; to: number; cover: Cover }[] = []
  let from = 0, base = -1
  for (let u = 0; u <= length; u++) {
    let lo = 255, hi = 0
    for (let v = 0; u < length && v < across; v++) {
      const i = (vertical ? u * w + v : v * w + u) * 4
      const l = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
      lo = Math.min(lo, l); hi = Math.max(hi, l)
    }
    const flat = u < length && hi - lo < 16
    if (base >= 0 && !(flat && Math.abs((lo + hi) / 2 - base) < 16)) {
      out.push({ from, to: u, cover: base < 128 ? 'dark' : 'light' })
      base = -1
    }
    if (flat && base < 0) { from = u; base = (lo + hi) / 2 }
  }
  return out
}

/**
 * The characters of `text` that lie between two fractions of its width, if they are really
 * text: gaps, dotted leaders and underscores leave an empty stretch too, but hide nothing.
 */
export function hiddenPart(text: string, from: number, to: number): string | null {
  const part = [...text].reduce<{ at: number; s: string }>(({ at, s }, c) => {
    const end = at + c.length
    return { at: end, s: fracAt(text, at) >= from - 0.005 && fracAt(text, end) <= to + 0.005 ? s + c : s }
  }, { at: 0, s: '' }).s.trim()
  const letters = part.match(/[\p{L}\p{N}]/gu)?.length ?? 0
  return letters >= 2 && letters >= part.replace(/\s/g, '').length / 2 ? part : null
}

const SCALE = 2 // render at 144 dpi: enough to see the edges of small glyphs

/**
 * Find text that is in the file but not visible: covered by a box, an image or an
 * annotation (a "redaction" that only hides), or drawn in the background colour.
 */
export async function findCoveredText(pdf: LoadedPdf, progress?: Progress, signal?: AbortSignal): Promise<CoveredText[]> {
  const runs = await textRuns(pdf)
  const out: CoveredText[] = []
  const pages = [...new Set(runs.map((r) => r.page))]
  for (let k = 0; k < pages.length; k++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const index = pages[k]
    const size = await pageSize(pdf.id, pdf.bytes, index)
    const { canvas } = await renderPageCanvas(pdf, index, 72 * SCALE)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const sx = canvas.width / size.width, sy = canvas.height / size.height
    for (const run of runs.filter((r) => r.page === index)) {
      // The middle band of the run's box, where glyphs are (the box is padded for redaction).
      const { rect } = run
      const [dx, dy] = run.dir
      const vertical = Math.abs(dy) > Math.abs(dx)
      const px = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)))
      const [x0, x1] = (vertical ? [rect.x + rect.w * 0.3, rect.x + rect.w * 0.7] : [rect.x + 1, rect.x + rect.w - 1]).map((v) => px(v * sx, canvas.width))
      const [y0, y1] = (vertical ? [rect.y + 1, rect.y + rect.h - 1] : [rect.y + rect.h * 0.3, rect.y + rect.h * 0.75]).map((v) => px(v * sy, canvas.height))
      const w = x1 - x0, h = y1 - y0
      if (w < 2 || h < 2) continue
      const pixels = ctx.getImageData(x0, y0, w, h).data
      const cover = coverOf(pixels)
      if (cover) { out.push({ ...run, cover }); continue }
      // The box may cover only part of the line ("Name: ████").
      if (Math.min(Math.abs(dx), Math.abs(dy)) > 1) continue // shortcut: slanted text is only checked as a whole run
      const length = vertical ? h : w
      const em = ((vertical ? rect.w * sx : rect.h * sy) - 2 * SCALE) / 1.2
      for (const s of flatStretches(pixels, w, h, vertical)) {
        // Paper between words is flat as well, so an empty light stretch has to be wider.
        if (s.to - s.from < em * (s.cover === 'dark' ? 1 : 1.5)) continue
        const back = (vertical ? dy : dx) < 0
        const text = hiddenPart(run.text, (back ? length - s.to : s.from) / length, (back ? length - s.from : s.to) / length)
        if (text) out.push({ ...run, text, cover: s.cover })
      }
    }
    canvas.width = canvas.height = 0
    progress?.((k + 1) / pages.length)
  }
  return out
}

export const rectsOf = (hits: CoveredText[], page: number): VisualRect[] => hits.filter((h) => h.page === page).map((h) => h.rect)
