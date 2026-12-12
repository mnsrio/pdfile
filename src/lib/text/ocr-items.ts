import type { TextItem } from './layout'

type Box = { x0: number; y0: number; x1: number; y1: number }
export type OcrLine = { words: { text: string; bbox: Box }[]; bbox: Box }

/**
 * OCR words (pixel boxes, top-left origin, rendered at `dpi`) as text items in PDF user
 * space (points, bottom-left origin), so scanned pages go through the same layout code.
 * shortcut: assumes an unrotated page; rotated scans get their words in visual space.
 */
export function ocrLinesToItems(lines: OcrLine[], pageHeight: number, dpi: number): TextItem[] {
  const s = 72 / dpi
  const out: TextItem[] = []
  for (const line of lines) {
    // One size per line keeps a line together in itemsToLines; the baseline is the line's bottom.
    const height = (line.bbox.y1 - line.bbox.y0) * s * 0.8
    const y = pageHeight - line.bbox.y1 * s + height * 0.2
    const words = line.words.filter((w) => w.text.trim())
    words.forEach((w, i) => out.push({
      str: i < words.length - 1 ? `${w.text} ` : w.text,
      x: w.bbox.x0 * s,
      y,
      width: (w.bbox.x1 - w.bbox.x0) * s,
      height,
      hasEOL: i === words.length - 1,
    }))
  }
  return out
}
