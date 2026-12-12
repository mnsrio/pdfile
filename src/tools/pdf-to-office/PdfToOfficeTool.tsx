import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookOpen, FileCode, FileSpreadsheet, FileText, Presentation, Sheet } from 'lucide-react'
import { ToolShell } from '@/components/tool/ToolShell'
import { FileCard } from '@/components/tool/FileCard'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Segmented } from '@/components/ui/segmented'
import { useToolFiles } from '@/hooks/useToolFiles'
import { throwIfAborted, useJob, yieldToUI } from '@/hooks/useJob'
import { extractItems } from '@/lib/text/extract'
import { itemsToLines, pagesToBlocks, type Line } from '@/lib/text/layout'
import { itemsToGrid } from '@/lib/text/table'
import { rasterizePage } from '@/lib/raster'
import { renderPageCanvas } from '@/lib/render'
import { pageSize } from '@/lib/pdfjs'
import { createOcr, type OcrLang } from '@/lib/ocr'
import { ocrLinesToItems, type OcrLine } from '@/lib/text/ocr-items'
import type { TextItem } from '@/lib/text/layout'
import { LanguagePicker } from '@/tools/ocr/LanguagePicker'
import { outputName } from '@/lib/download'

export type OfficeFormat = 'docx' | 'xlsx' | 'pptx' | 'html' | 'epub' | 'csv'
const TOOL = { docx: 'pdfToWord', xlsx: 'pdfToExcel', pptx: 'pdfToPpt', html: 'pdfToHtml', epub: 'pdfToEpub', csv: 'pdfToCsv' } as const
const ICON = { docx: FileText, xlsx: FileSpreadsheet, pptx: Presentation, html: FileCode, epub: BookOpen, csv: Sheet }
/** Formats built from the page text as headings/paragraphs (scans come as pictures). */
const FLOWING = new Set<OfficeFormat>(['docx', 'html', 'epub'])
const hasText = (lines: Line[]) => lines.some((l) => /[\p{L}\p{N}]/u.test(l.text))
const OCR_DPI = 300

/** Recognise the text of scanned pages in place, as positioned items. Returns how many pages were read. */
async function ocrScans(pdf: Parameters<typeof rasterizePage>[0], items: TextItem[][], langs: OcrLang[], progress: (f: number) => void, signal: AbortSignal) {
  const todo = items.map((it, i) => (hasText(itemsToLines(it)) ? -1 : i)).filter((i) => i >= 0)
  if (!todo.length) return 0
  let step = 0
  const worker = await createOcr(langs, OCR_DPI, (status, p) => { if (status === 'recognizing text') progress((step + p) / todo.length) })
  const stop = () => void worker.terminate()
  signal.addEventListener('abort', stop)
  try {
    for (step = 0; step < todo.length; step++) {
      throwIfAborted(signal)
      const i = todo[step]
      const { canvas } = await renderPageCanvas(pdf, i, OCR_DPI)
      const r = await worker.recognize(canvas, {}, { blocks: true })
      canvas.width = canvas.height = 0
      const lines: OcrLine[] = (r.data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
      items[i] = ocrLinesToItems(lines, (await pageSize(pdf.id, pdf.bytes, i)).height, OCR_DPI)
    }
    return todo.length
  } finally {
    signal.removeEventListener('abort', stop)
    void worker.terminate().catch(() => {})
  }
}

export function PdfToOfficeTool({ format }: { format: OfficeFormat }) {
  const { t, i18n } = useTranslation()
  const files = useToolFiles({ multiple: false })
  const job = useJob()
  const pdf = files.files[0]
  const [pictures, setPictures] = useState(false)
  const [sheets, setSheets] = useState<'page' | 'one'>('page')
  const [ocr, setOcr] = useState(true)
  const [langs, setLangs] = useState<OcrLang[]>(['aze', 'eng'])
  const Icon = ICON[format]

  const convert = () =>
    job.run(outputName(pdf.file.name, 'converted', format), async (signal, progress) => {
      const items = await extractItems(pdf, (f) => progress(f * 0.05), signal)
      const read = ocr && langs.length ? await ocrScans(pdf, items, langs, (f) => progress(0.05 + f * 0.25), signal) : 0
      const lines = items.map(itemsToLines)
      const textPages = lines.filter(hasText).length
      const title = pdf.file.name.replace(/\.pdf$/i, '')
      const name = pdf.file.name.replace(/\.pdf$/i, '') + '.' + format
      let data: Uint8Array
      let note: string | undefined
      if (FLOWING.has(format)) {
        const blocks = pagesToBlocks(lines)
        const pages = []
        for (let i = 0; i < pdf.pageCount; i++) {
          throwIfAborted(signal)
          // Pages without text (scans) always come as pictures, so nothing is lost.
          const image = pictures || !hasText(lines[i]) ? await rasterizePage(pdf, i, 150, 0.8) : undefined
          pages.push({ blocks: blocks[i], image })
          progress(0.3 + (0.6 * (i + 1)) / pdf.pageCount)
          await yieldToUI()
        }
        const lang = i18n.language
        const label = (n: number) => t('common.page', { n })
        if (format === 'html') data = (await import('@/lib/office/ebook')).writeHtml(pages, title, lang, label)
        else if (format === 'epub') data = await (await import('@/lib/office/ebook')).writeEpub(pages, title, lang, label)
        else data = await (await import('@/lib/office/docx')).writeDocx(pages, title)
        if (textPages < pdf.pageCount) note = t('pdfToOffice.scanPages', { count: pdf.pageCount - textPages })
      } else if (format === 'csv') {
        data = (await import('@/lib/office/ebook')).writeCsv(items.map(itemsToGrid))
        if (!textPages) note = t('pdfToOffice.noText')
      } else if (format === 'xlsx') {
        const { writeXlsx } = await import('@/lib/office/xlsx')
        const grids = items.map(itemsToGrid)
        const list = sheets === 'one'
          ? [{ name: title, rows: grids.flatMap((g, i) => (i && g.length ? [[], ...g] : g)) }]
          : grids.map((rows, i) => ({ name: t('common.page', { n: i + 1 }), rows }))
        data = await writeXlsx(list)
        if (!textPages) note = t('pdfToOffice.noText')
      } else {
        const { writePptx } = await import('@/lib/office/pptx')
        const slides = []
        for (let i = 0; i < pdf.pageCount; i++) {
          throwIfAborted(signal)
          const p = await rasterizePage(pdf, i, 150, 0.85)
          slides.push({ jpg: p.jpg, width: p.width, height: p.height, notes: lines[i].map((l) => l.text).join('\n') })
          progress(0.3 + (0.6 * (i + 1)) / pdf.pageCount)
          await yieldToUI()
        }
        data = await writePptx(slides, title)
      }
      if (read) note = [t('pdfToOffice.ocrDone', { count: read }), note].filter(Boolean).join(' ')
      return { results: [{ name, data }], note }
    })

  return (
    <ToolShell
      toolId={TOOL[format]}
      multiple={false}
      files={files}
      job={job}
      workspace={pdf && <div className="max-w-56"><FileCard pdf={pdf} /></div>}
      options={
        <>
          {FLOWING.has(format) && (
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="pics">{t('pdfToOffice.pictures')}</Label>
              <Switch id="pics" checked={pictures} onCheckedChange={setPictures} />
            </div>
          )}
          {format === 'xlsx' && (
            <Segmented label={t('pdfToOffice.sheets')} value={sheets} onChange={setSheets}
              options={[{ value: 'page', label: t('pdfToOffice.sheetPerPage') }, { value: 'one', label: t('pdfToOffice.oneSheet') }]} />
          )}
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="ocr">{t('pdfToOffice.ocr')}</Label>
            <Switch id="ocr" checked={ocr} onCheckedChange={setOcr} />
          </div>
          {ocr && <div className="rounded-xl border p-3"><LanguagePicker langs={langs} onChange={setLangs} /></div>}
          <p className="text-xs text-muted-foreground">{t(`pdfToOffice.about.${format}`)}</p>
          <Button size="lg" className="w-full" onClick={() => void convert()}><Icon /> {t(`pdfToOffice.action.${format}`)}</Button>
        </>
      }
    />
  )
}
