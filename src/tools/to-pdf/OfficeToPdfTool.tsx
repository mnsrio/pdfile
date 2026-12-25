import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookOpen, FileCode, FileDown, FileSpreadsheet, FileText, NotebookText, Presentation, X } from 'lucide-react'
import { ToolShell } from '@/components/tool/ToolShell'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { useFileSet } from '@/hooks/useFileSet'
import { throwIfAborted, useJob } from '@/hooks/useJob'
import { disposeDoc, docLoader, type DocKind } from '@/lib/office/load'
import { docToPdf } from '@/lib/office/to-pdf'
import type { Orientation } from '@/lib/office/sheets-flow'
import { formatBytes } from '@/lib/utils'

const TOOL = { docx: 'wordToPdf', xlsx: 'excelToPdf', pptx: 'pptToPdf', html: 'htmlToPdf', text: 'textToPdf', epub: 'epubToPdf' } as const
const ICON = { docx: FileText, xlsx: FileSpreadsheet, pptx: Presentation, html: FileCode, text: NotebookText, epub: BookOpen }
const loaders = { any: docLoader(), docx: docLoader('docx'), xlsx: docLoader('xlsx'), pptx: docLoader('pptx'), html: docLoader('html'), text: docLoader('text'), epub: docLoader('epub') }
const pdfName = (name: string) => name.replace(/\.[^.]+$/, '') + '.pdf'

/** Without `kind`, takes a mix of all document types and tells them apart by extension. */
export function OfficeToPdfTool({ kind }: { kind?: DocKind }) {
  const { t } = useTranslation()
  const files = useFileSet(loaders[kind ?? 'any'], disposeDoc, true)
  const job = useJob()
  const [orientation, setOrientation] = useState<Orientation>('auto')
  const list = files.files
  const kinds = [...new Set(list.map((f) => f.kind))]

  const convert = () =>
    job.run('converted.zip', async (signal, progress) => {
      const results = []
      let skipped = 0
      for (const [i, f] of list.entries()) {
        throwIfAborted(signal)
        const step = (p: number) => progress((i + p) / list.length)
        const { data, skipped: n } = await docToPdf(f, orientation, signal, step)
        skipped += n
        results.push({ name: pdfName(f.file.name), data })
        step(1)
      }
      return { results, note: skipped ? t('officeToPdf.skipped', { count: skipped }) : undefined }
    })

  return (
    <ToolShell
      toolId={kind ? TOOL[kind] : 'fileToPdf'}
      accept={kind ?? 'document'}
      multiple
      files={files}
      job={job}
      workspace={
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((f) => {
            const Icon = ICON[f.kind]
            return (
            <li key={f.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
              <span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="size-6" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={f.file.name}>{f.file.name}</p>
                <p className="text-xs text-muted-foreground">{formatBytes(f.bytes.byteLength)}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => files.remove(f.id)} aria-label={`${t('common.remove')}: ${f.file.name}`}>
                <X />
              </Button>
            </li>
            )
          })}
        </ul>
      }
      options={
        <>
          {kinds.some((k) => k !== 'pptx') && (
            <Segmented<Orientation> label={t('imageToPdf.orientation')} value={orientation} onChange={setOrientation}
              options={[{ value: 'auto', label: t('imageToPdf.auto') }, { value: 'portrait', label: t('imageToPdf.portrait') }, { value: 'landscape', label: t('imageToPdf.landscape') }]} />
          )}
          {kinds.map((k) => <p key={k} className="text-xs text-muted-foreground">{t(`officeToPdf.about.${k}`)}</p>)}
          <Button size="lg" className="w-full" disabled={!list.length} onClick={() => void convert()}>
            <FileDown /> {t('officeToPdf.action')}
          </Button>
        </>
      }
    />
  )
}
