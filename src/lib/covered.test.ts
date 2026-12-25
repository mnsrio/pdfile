import { describe, expect, it } from 'vitest'
import { coverOf, flatStretches, hiddenPart } from './covered'

const patch = (w: number, h: number, px: (x: number, y: number) => number) => {
  const a = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = px(x, y), i = (y * w + x) * 4; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255 }
  return a
}

describe('coverOf', () => {
  it('sees a black box', () => expect(coverOf(patch(40, 10, () => 2))).toBe('dark'))
  it('sees a white-out', () => expect(coverOf(patch(40, 10, () => 253))).toBe('light'))
  it('sees visible text (glyph strokes on paper)', () => expect(coverOf(patch(40, 10, (x) => (x % 5 === 0 ? 20 : 250)))).toBeNull())
  it('ignores JPEG-like noise on a box', () => expect(coverOf(patch(40, 10, (x, y) => 5 + ((x * 7 + y * 3) % 6)))).toBe('dark'))
  it('needs a few pixels', () => expect(coverOf(patch(1, 1, () => 0))).toBeNull())
})

describe('partly covered line', () => {
  const line = (x: number) => (x >= 40 && x < 80 ? 0 : x % 5 === 0 ? 20 : 250) // text, then a black box
  it('finds the box along the line', () => {
    const wide = flatStretches(patch(120, 10, line), 120, 10).filter((s) => s.to - s.from > 10)
    expect(wide).toEqual([{ from: 40, to: 80, cover: 'dark' }])
  })
  it('finds it in vertical text', () =>
    expect(flatStretches(patch(10, 120, (_, y) => line(y)), 10, 120, true).some((s) => s.from === 40 && s.to === 80 && s.cover === 'dark')).toBe(true))
  it('names the hidden characters', () => expect(hiddenPart('aaaaabbbbb', 0.5, 1)).toBe('bbbbb'))
  it('ignores gaps, leaders and underscores', () => {
    expect(hiddenPart('Ad:          Leyla', 0.2, 0.7)).toBeNull()
    expect(hiddenPart('Fəsil 1 ............ 12', 0.3, 0.8)).toBeNull()
    expect(hiddenPart('Ad: ____________', 0.2, 1)).toBeNull()
  })
})
