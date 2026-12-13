import { describe, expect, it } from 'vitest'
import { ocrLinesToItems } from './ocr-items'
import { itemsToLines } from './layout'

const word = (text: string, x0: number, y0: number, x1: number, y1: number) => ({ text, bbox: { x0, y0, x1, y1 } })

describe('ocrLinesToItems', () => {
  // 144 dpi: 2 px per point; page 792 pt high
  const lines = [
    { bbox: { x0: 100, y0: 100, x1: 400, y1: 140 }, words: [word('Salam', 100, 100, 220, 140), word('dünya', 240, 100, 400, 140)] },
    { bbox: { x0: 100, y0: 200, x1: 300, y1: 240 }, words: [word('İkinci', 100, 200, 300, 240), word(' ', 300, 200, 310, 240)] },
  ]
  const items = ocrLinesToItems(lines, 792, 144)

  it('converts pixels to points with a bottom-left origin', () => {
    expect(items[0]).toMatchObject({ str: 'Salam ', x: 50, width: 60, hasEOL: false })
    expect(items[1]).toMatchObject({ str: 'dünya', x: 120, hasEOL: true })
    expect(items[0].y).toBeCloseTo(792 - 70 + 16 * 0.2) // bottom of the line at 70 pt from the top
  })
  it('drops blank words', () => expect(items).toHaveLength(3))
  it('keeps the reading order through the layout code', () => {
    expect(itemsToLines(items).map((l) => l.text)).toEqual(['Salam dünya', 'İkinci'])
  })
})
