import { describe, expect, it } from 'vitest'
import { cardKey, cards, groups, tools } from './registry'
import az from '@/i18n/locales/az.json'
import en from '@/i18n/locales/en.json'
import ru from '@/i18n/locales/ru.json'

type Texts = Record<string, Record<string, { title?: string; desc?: string }>>
const locales = [az, en, ru] as unknown as Texts[]

describe('tool registry', () => {
  it('keeps every published path', () => {
    const published = ['merge', 'split', 'alternate-mix', 'pages-per-sheet', 'remove-pages', 'extract-pages', 'organize', 'compress', 'ocr', 'repair', 'pdf-to-pdfa', 'image-to-pdf', 'scan', 'create-pdf', 'text-to-pdf', 'html-to-pdf', 'word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf', 'epub-to-pdf', 'pdf-to-image', 'extract-images', 'pdf-to-word', 'pdf-to-excel', 'pdf-to-powerpoint', 'pdf-to-html', 'pdf-to-epub', 'pdf-to-csv', 'pdf-to-text', 'edit', 'rotate', 'crop', 'page-numbers', 'watermark', 'flatten', 'forms', 'create-form', 'sign', 'protect', 'unlock', 'redact', 'redaction-check', 'privacy-check', 'metadata', 'compare', 'size-analyzer', 'workflow', 'file-to-pdf']
    expect(tools.map((t) => t.path).sort()).toEqual(published.sort())
  })
  it('has unique ids', () => {
    expect(new Set(tools.map((t) => t.id)).size).toBe(tools.length)
  })
  it('puts every tool on exactly one card', () => {
    const onCards = cards.flatMap((c) => [...c.modes, ...(c.aliases ?? [])])
    expect(onCards.sort()).toEqual(tools.map((t) => t.id).sort())
    expect(new Set(cards.map((c) => c.group))).toEqual(new Set(groups))
  })
  it('has texts for every tool, card and tab in every language', () => {
    for (const locale of locales) {
      for (const key of [...tools.map((t) => `tools.${t.id}`), ...cards.map(cardKey)]) {
        const [ns, id] = key.split('.')
        expect(locale[ns][id]?.title, key).toBeTruthy()
        expect(locale[ns][id]?.desc, key).toBeTruthy()
      }
      for (const id of cards.flatMap((c) => (c.modes.length > 1 ? c.modes : []))) expect(locale.modes[id], id).toBeTruthy()
    }
  })
})
