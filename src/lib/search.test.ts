import { describe, expect, it } from 'vitest'
import { matches } from './search'

describe('matches', () => {
  it('ignores case, Azerbaijani letters and word order', () => {
    expect(matches('sekil pdf', 'PDF → Şəkil')).toBe(true)
    expect(matches('IMZALA', 'İmzala')).toBe(true)
    expect(matches('sıx', 'Six')).toBe(true)
  })
  it('needs every word', () => {
    expect(matches('word excel', 'PDF to Word')).toBe(false)
    expect(matches('word', 'Remove the password')).toBe(false)
    expect(matches('pdf/a', 'PDF to PDF/A')).toBe(true)
  })
})
