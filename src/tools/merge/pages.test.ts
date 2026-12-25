import { describe, expect, it } from 'vitest'
import { allPages, groupByFile, isEdited, syncPages } from './pages'

const a = { id: 'a', pageCount: 2 }
const b = { id: 'b', pageCount: 2 }
const c = { id: 'c', pageCount: 1 }
const names = (pages: { file: string; source: number }[]) => pages.map((p) => `${p.file}${p.source}`).join(' ')

describe('merge pages', () => {
  const [a0, a1, b0, b1] = allPages([a, b])

  it('keeps the arrangement when files are added or removed, and does not bring removed pages back', () => {
    expect(names(syncPages([b1, a0, b0], [a, b], [a, b, c]))).toBe('b1 a0 b0 c0')
    expect(names(syncPages([b1, a0, b0], [a, b], [b]))).toBe('b1 b0')
  })
  it('groups pages by file when files are reordered, keeping changes inside each file', () => {
    expect(names(groupByFile([a1, b0, a0], [b, a]))).toBe('b0 a1 a0')
  })
  it('knows whether anything differs from whole files in order', () => {
    expect(isEdited([a0, a1, b0, b1], [a, b])).toBe(false)
    expect(isEdited([a0, a1, b0, b1], [b, a])).toBe(true)
    expect(isEdited([a0, a1, b0], [a, b])).toBe(true)
    expect(isEdited([{ ...a0, rotation: 90 }, a1, b0, b1], [a, b])).toBe(true)
  })
})
