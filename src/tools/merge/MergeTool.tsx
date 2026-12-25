import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Combine, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { ToolShell } from '@/components/tool/ToolShell'
import { SortableGrid } from '@/components/tool/SortableGrid'
import { FileCard } from '@/components/tool/FileCard'
import { IconBtn } from '@/components/tool/IconBtn'
import { PageTile, accentColors } from '@/components/tool/PageTile'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Segmented } from '@/components/ui/segmented'
import { useFileSet } from '@/hooks/useFileSet'
import { useJob } from '@/hooks/useJob'
import { disposePdf } from '@/lib/files'
import { warmUpPdfjs } from '@/lib/pdfjs'
import type { Rotation } from '@/lib/pdf/organize'
import { runInWorker } from '@/lib/worker-client'
import { outputName } from '@/lib/download'
import { loadMergeFiles, type MergeFile } from './load'
import { allPages, groupByFile, isEdited, syncPages, type MergePage } from './pages'

/** Join PDFs, documents and images: whole files in order, or every page arranged by hand. */
export default function MergeTool() {
  const { t } = useTranslation()
  useEffect(warmUpPdfjs, [])
  const files = useFileSet<MergeFile>(loadMergeFiles, disposePdf, true)
  const job = useJob()
  const [view, setView] = useState<'files' | 'pages'>('files')
  const [pages, setPages] = useState<MergePage[]>([])
  const [synced, setSynced] = useState<MergeFile[]>([])
  const list = files.files

  if (list !== synced) {
    setSynced(list)
    setPages(syncPages(pages, synced, list))
  }

  const enough = list.length >= 2
  const edited = isEdited(pages, list)
  const indexOf = new Map(list.map((f, i) => [f.id, i]))
  const rotate = (page: MergePage) => setPages((prev) => prev.map((p) => (p === page ? { ...p, rotation: ((p.rotation + 90) % 360) as Rotation } : p)))

  const merge = () =>
    job.run(outputName(list[0].file.name, 'merged', 'zip'), async (signal) => {
      const ops = pages.map(({ file, source, rotation }) => ({ file: indexOf.get(file)!, source, rotation }))
      const data = await runInWorker((api) => api.mergePages(list.map((f) => f.bytes), ops), signal)
      const skipped = list.reduce((n, f) => n + (f.skipped ?? 0), 0)
      return { results: [{ name: outputName(list[0].file.name, 'merged'), data }], note: skipped ? t('officeToPdf.skipped', { count: skipped }) : undefined }
    })

  return (
    <ToolShell
      toolId="merge"
      accept="any"
      multiple
      files={files}
      job={job}
      workspace={
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Segmented label={t('merge.view')} value={view} onChange={setView}
              options={[{ value: 'files', label: t('merge.files') }, { value: 'pages', label: t('merge.pages') }]} />
            <p className="text-sm text-muted-foreground">{t('common.dragHint')}</p>
          </div>
          {files.loading && <Progress indeterminate aria-label={t('common.loading')} />}
          {view === 'files' ? (
            <SortableGrid
              items={list}
              getId={(f) => f.id}
              getLabel={(f) => f.file.name}
              onReorder={(next) => { files.setFiles(next); setPages(groupByFile(pages, next)) }}
              render={(f) => <FileCard pdf={f} pageCount={pages.filter((p) => p.file === f.id).length} onRemove={() => files.remove(f.id)} />}
            />
          ) : (
            <SortableGrid
              items={pages.filter((p) => indexOf.has(p.file))}
              getId={(p) => `${p.file}:${p.source}`}
              getLabel={(p, i) => `${i + 1}: ${list[indexOf.get(p.file)!].file.name}, ${t('common.page', { n: p.source + 1 })}`}
              onReorder={setPages}
              className="grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2"
              render={(p, i) => {
                const f = list[indexOf.get(p.file)!]
                return (
                  <div className="group relative cursor-grab active:cursor-grabbing">
                    <PageTile pdf={f} pageIndex={p.source} rotation={p.rotation} accent={accentColors[indexOf.get(p.file)! % accentColors.length]}
                      label={<span className="block max-w-[130px] truncate" title={f.file.name}>{i + 1} · {f.file.name}</span>} />
                    <div className="absolute inset-x-0 top-2 flex justify-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      <IconBtn label={t('organize.rotate')} onClick={() => rotate(p)}><RotateCw /></IconBtn>
                      <IconBtn label={t('organize.delete')} onClick={() => setPages((prev) => prev.filter((x) => x !== p))}><Trash2 /></IconBtn>
                    </div>
                  </div>
                )
              }}
            />
          )}
        </>
      }
      options={
        <>
          <p className="text-sm text-muted-foreground">{t('common.pages', { count: pages.length })}</p>
          {!enough && <p className="text-sm text-muted-foreground">{t('merge.minFiles')}</p>}
          {edited && (
            <>
              <p className="text-sm text-muted-foreground">{t('merge.edited')}</p>
              <Button variant="outline" className="w-full" onClick={() => setPages(allPages(list))}><RotateCcw /> {t('organize.reset')}</Button>
            </>
          )}
          <Button size="lg" className="w-full" disabled={!enough || !pages.length || files.loading} onClick={() => void merge()}>
            <Combine /> {t('merge.action')}
          </Button>
        </>
      }
    />
  )
}
