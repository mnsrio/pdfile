import { describe, expect, it } from 'vitest'
import { paperToAlpha } from './trim'

describe('paperToAlpha', () => {
  // 120×60 photo: paper fades from bright (240) on the left to shadow (150) on the right,
  // with a dark-blue horizontal ink stroke 4 px thick across the middle.
  const w = 120, h = 60
  const img = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    const ink = y >= 28 && y < 32
    const p = 240 - (90 * x) / w
    img.set(ink ? [20, 30, 90, 255] : [p, p, p, 255], i)
  }
  paperToAlpha(img, w, h)
  const alpha = (x: number, y: number) => img[(y * w + x) * 4 + 3]

  it('clears paper in bright light and in shadow', () => {
    expect(alpha(5, 5)).toBe(0)
    expect(alpha(115, 50)).toBe(0) // 150 grey would survive a fixed "near white" threshold
  })
  it('keeps the ink opaque and its colour', () => {
    expect(alpha(10, 29)).toBe(255)
    expect(alpha(110, 30)).toBe(255)
    expect(Array.from(img.subarray((30 * w + 60) * 4, (30 * w + 60) * 4 + 3))).toEqual([20, 30, 90])
  })
})
