import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FileDropzone, type Accept } from './FileDropzone'
import { Alert, FileErrors, JobError } from './Alerts'
import { ProcessingOverlay } from './ProcessingOverlay'
import { ResultPanel } from './ResultPanel'
import { HowTo, useHowTo } from './HowTo'
import { ModeTabs, takeHandover } from './ModeTabs'
import type { FileSet } from '@/hooks/useFileSet'

/** What the shell needs from any file set (covariant: no setters). */
type ShellFiles = Pick<FileSet, 'errors' | 'loading' | 'add' | 'reset'> & { files: readonly FileSet['files'][number][] }
import type { Job } from '@/hooks/useJob'
import { isMobileViewport, sizeWarning } from '@/lib/limits'
import { howToName } from '@/lib/howto'
import { asPdf } from '@/lib/files'
import { cn, formatBytes } from '@/lib/utils'
import { Progress } from '@/components/ui/progress'

interface Props {
  toolId: string
  multiple: boolean
  accept?: Accept
  files: ShellFiles
  /** Replaces the big dropzone when no files are loaded (e.g. camera). */
  emptyState?: ReactNode
  /** Extra content under the dropzone before any file is chosen. */
  intro?: ReactNode
  /** Extra content on the result screen (e.g. text preview). */
  resultExtra?: ReactNode
  job: Job
  /** Main area (thumbnails etc.), shown once files are loaded. */
  workspace: ReactNode
  /** Side panel with options and the action button. */
  options: ReactNode
}

/** Shared flow for every tool: select → options → process → download. */
export function ToolShell({ toolId, multiple, accept = 'pdf', files, job, workspace, options, emptyState, intro, resultExtra }: Props) {
  const { t } = useTranslation()
  const { state } = job
  const guide = howToName(toolId)
  const { visible, asked } = useHowTo(guide)
  // Next to the upload box; with files loaded, only when asked for.
  const askedGuide = asked && <div className="mx-auto mb-6 max-w-2xl"><HowTo name={guide} /></div>
  const totalBytes = files.files.reduce((s, f) => s + f.bytes.byteLength, 0)
  const totalPages = files.files.reduce((s, f) => s + f.pageCount, 0)
  const warning = files.files.length > 0 && sizeWarning(totalBytes, totalPages, isMobileViewport())

  const onFiles = (a: File[], r: string[]) => void files.add(a, r, accept === 'image' ? 'notImage' : accept === 'pdf' ? 'notPdf' : 'wrongType')

  // Files handed over by the tab the user came from.
  const { add } = files
  useEffect(() => { const f = takeHandover(); if (f.length) void add(f) }, [add])
  // After a job, go on with its result if it is a PDF; otherwise with the original files.
  const handover = () => {
    const done = state.status === 'done' && (accept === 'pdf' || accept === 'any') && state.results.length > 0 && state.results.every((r) => /\.pdf$/i.test(r.name))
    return done ? state.results.map((r) => new File([r.data as BlobPart], r.name, { type: 'application/pdf' })) : files.files.map((f) => (accept === 'any' ? asPdf(f) : f.file))
  }

  const header = (
    <div className="py-8 text-center">
      <h1 className="text-3xl font-bold tracking-tight">{t(`tools.${toolId}.title`)}</h1>
      <p className="mt-2 text-muted-foreground">{t(`tools.${toolId}.desc`)}</p>
      <ModeTabs toolId={toolId} getFiles={handover} />
    </div>
  )

  if (state.status === 'done') {
    return (
      <div className="mx-auto max-w-6xl px-4">
        {header}
        {askedGuide}
        <ResultPanel results={state.results} zipName={state.zipName} note={state.note} onReset={() => { job.reset(); files.reset() }} />
        {resultExtra}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4">
      {header}
      {files.files.length === 0 ? (
        <div className={cn('mx-auto grid gap-6', visible ? 'max-w-2xl lg:max-w-none lg:grid-cols-2' : 'max-w-2xl')}>
          <div className="min-w-0 space-y-4">
            {emptyState ?? <FileDropzone accept={accept} multiple={multiple} onFiles={onFiles} disabled={files.loading} />}
            {files.loading && <Progress indeterminate aria-label={t('common.loading')} />}
            <FileErrors errors={files.errors} />
            {intro}
          </div>
          {visible && <HowTo name={guide} />}
        </div>
      ) : (
        <>
        {askedGuide}
        <div className="grid gap-6 md:grid-cols-[1fr_300px] lg:grid-cols-[1fr_320px]">
          <section className="min-w-0 space-y-3">
            <FileErrors errors={files.errors} />
            {warning && (
              <Alert kind="warning">{t('warnings.large', { size: formatBytes(totalBytes), pages: totalPages })}</Alert>
            )}
            {workspace}
          </section>
          <aside className="h-fit min-w-0 space-y-4 rounded-xl border bg-card p-4 md:sticky md:top-20">
            {options}
            {state.status === 'error' && <JobError error={state.error} fileName={files.files[0]?.file.name} />}
            <FileDropzone compact accept={accept} multiple={multiple} onFiles={onFiles} disabled={files.loading} />
          </aside>
        </div>
        </>
      )}
      {state.status === 'running' && <ProcessingOverlay onCancel={job.cancel} progress={state.progress} />}
    </div>
  )
}
