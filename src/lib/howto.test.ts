import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { howToName, howToStore } from './howto'
import { tools } from '@/tools/registry'

describe('how-to', () => {
  it('has a GIF for the home page and every tool', () => {
    for (const name of ['home', ...tools.map((t) => howToName(t.id))]) expect(existsSync(`public/howto/${name}.gif`), name).toBe(true)
  })
  it('hides one how-to and opens all again', () => {
    howToStore.hide('merge')
    howToStore.hide('split')
    expect(howToStore.get().hidden).toEqual(['merge', 'split'])
    howToStore.openAll()
    expect(howToStore.get()).toEqual({ hidden: [], opened: 1 })
  })
})
