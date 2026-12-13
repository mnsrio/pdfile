/** Crop a canvas to its non-transparent pixels (plus `pad`) and return it as PNG bytes. */
export async function trimToPng(canvas: HTMLCanvasElement, pad = 4): Promise<{ bytes: Uint8Array; width: number; height: number; url: string } | null> {
  const ctx = canvas.getContext('2d')!
  const { width: w, height: h } = canvas
  const data = ctx.getImageData(0, 0, w, h).data
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  if (x1 < 0) return null
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad)
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad)
  const out = document.createElement('canvas')
  out.width = x1 - x0 + 1
  out.height = y1 - y0 + 1
  out.getContext('2d')!.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  const blob = await new Promise<Blob>((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), 'image/png'))
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: out.width, height: out.height, url: URL.createObjectURL(blob) }
}

const CELL = 24

/**
 * Turn the paper of a photographed or scanned signature transparent, in place (RGBA).
 * The paper's brightness is measured per cell (its bright pixels) and interpolated, so
 * shadows, grey paper and uneven light are removed too; ink keeps its colour, and edges fade.
 */
export function paperToAlpha(d: Uint8ClampedArray, w: number, h: number) {
  const lum = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
  const cw = Math.ceil(w / CELL), ch = Math.ceil(h / CELL)
  const paper = new Float32Array(cw * ch)
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const vals: number[] = []
    for (let y = cy * CELL; y < Math.min(h, (cy + 1) * CELL); y++) for (let x = cx * CELL; x < Math.min(w, (cx + 1) * CELL); x++) vals.push(lum[y * w + x])
    vals.sort((a, b) => a - b)
    paper[cy * cw + cx] = vals[Math.floor(vals.length * 0.9)] // signature strokes rarely cover 90 % of a cell
  }
  const at = (x: number, y: number) => paper[Math.min(ch - 1, Math.max(0, y)) * cw + Math.min(cw - 1, Math.max(0, x))]
  for (let y = 0; y < h; y++) {
    const fy = y / CELL - 0.5, y0 = Math.floor(fy), ty = fy - y0
    for (let x = 0; x < w; x++) {
      const fx = x / CELL - 0.5, x0 = Math.floor(fx), tx = fx - x0
      const bg = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty
      const dark = bg > 0 ? (bg - lum[y * w + x]) / bg : 1
      const a = Math.min(1, Math.max(0, (dark - 0.1) / 0.25))
      d[(y * w + x) * 4 + 3] = Math.round(d[(y * w + x) * 4 + 3] * a)
    }
  }
}

/** Make the paper behind a scanned/photographed signature transparent. */
export function removeWhite(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  paperToAlpha(img.data, img.width, img.height)
  ctx.putImageData(img, 0, 0)
}
