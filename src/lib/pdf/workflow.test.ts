import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { ordered, runWorkflow } from './workflow'
import { makePdf } from '@/test/fixtures'
import { fontBytes, pageTexts } from '@/test/pdftext'
import { resolve } from 'node:path'
import { configureQpdf } from '@/lib/qpdf'

configureQpdf(() => resolve('node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm'))

const noEncode = async () => null

describe('runWorkflow', () => {
  it('runs steps in order: n-up, then numbers on the new sheets, rotation, metadata removed', async () => {
    const src = await makePdf(4)
    const out = await runWorkflow(src, [
      { op: 'nup', perSheet: 2 },
      { op: 'pageNumbers', position: 'bottom-center', template: '{n} / {total}' },
      { op: 'rotate', angle: 90 },
      { op: 'metadata' },
    ], fontBytes(), noEncode)
    const doc = await PDFDocument.load(out, { updateMetadata: false })
    expect(doc.getPageCount()).toBe(2)
    expect(doc.getPage(0).getRotation().angle).toBe(90)
    expect(doc.getProducer()).toBeUndefined()
    const texts = await pageTexts(out)
    expect(texts[1].map((t) => t.str).join(' ')).toContain('2 / 2')
  })

  it('always encrypts last', () => {
    expect(ordered([{ op: 'protect', password: 'x' }, { op: 'metadata' }]).map((s) => s.op)).toEqual(['metadata', 'protect'])
  })

  it('encrypted output needs the password', async () => {
    const out = await runWorkflow(await makePdf(1), [{ op: 'protect', password: 'gizli' }, { op: 'compress', level: 'low' }], fontBytes(), noEncode)
    await expect(PDFDocument.load(out)).rejects.toThrow(/encrypted/i)
  })
})
