import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Bold, FileDown, Heading1, Heading2, ImagePlus, Italic, List, ListOrdered, Pilcrow, Underline } from 'lucide-react'
import { HowTo, useHowTo } from '@/components/tool/HowTo'
import { ResultPanel } from '@/components/tool/ResultPanel'
import { ProcessingOverlay } from '@/components/tool/ProcessingOverlay'
import { JobError } from '@/components/tool/Alerts'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { useJob } from '@/hooks/useJob'
import { A4, A4_LANDSCAPE } from '@/lib/flow/types'
import { loadFaces } from '@/lib/fonts'
import { facesUsed } from '@/lib/flow/faces'
import { runInWorker } from '@/lib/worker-client'

const DRAFT = 'pdfile-create-draft'

export default function CreatePdfTool() {
  const { t } = useTranslation()
  const job = useJob()
  const { visible } = useHowTo('create-pdf')
  const editor = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const [empty, setEmpty] = useState(true)
  const [landscape, setLandscape] = useState(false)

  // The draft stays in this browser only, so a reload or a slip of the back button loses nothing.
  useEffect(() => {
    const el = editor.current
    if (!el) return // result screen: no editor
    el.innerHTML = localStorage.getItem(DRAFT) ?? ''
    setEmpty(!el.textContent?.trim() && !el.querySelector('img'))
  }, [job.state.status])
  const onInput = () => {
    const el = editor.current!
    setEmpty(!el.textContent?.trim() && !el.querySelector('img'))
    try { localStorage.setItem(DRAFT, el.innerHTML) } catch { /* quota (big images): keep editing, just unsaved */ }
  }

  const cmd = (name: string, value?: string) => {
    editor.current!.focus()
    document.execCommand(name, false, value)
    onInput()
  }
  const addImage = (file?: File) => {
    if (!file) return
    const r = new FileReader()
    r.onload = () => cmd('insertImage', r.result as string)
    r.readAsDataURL(file)
  }

  const create = () =>
    job.run('document.pdf', async () => {
      const { htmlToFlow } = await import('@/lib/flow/html')
      const flow = await htmlToFlow(`<html><body>${editor.current!.innerHTML}</body></html>`)
      flow.page = landscape ? A4_LANDSCAPE : A4
      const faces = await loadFaces(facesUsed(flow))
      const data = await runInWorker((api) => api.layoutPdf(flow, faces))
      const name = (flow.title?.slice(0, 60).replace(/[\\/:*?"<>|]+/g, '').trim() || t('createPdf.untitled')) + '.pdf'
      return [{ name, data }]
    })

  const tool = (label: string, icon: ReactNode, run: () => void) => (
    <Button type="button" variant="ghost" size="icon" title={label} aria-label={label} onMouseDown={(e) => e.preventDefault()} onClick={run}>{icon}</Button>
  )

  return (
    <div className="mx-auto max-w-6xl px-4">
      <div className="py-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight">{t('tools.createPdf.title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('tools.createPdf.desc')}</p>
      </div>
      {visible && <div className="mx-auto mb-6 max-w-xl"><HowTo name="create-pdf" /></div>}
      {job.state.status === 'done' ? (
        <ResultPanel results={job.state.results} zipName={job.state.zipName} note={job.state.note} onReset={job.reset} />
      ) : (
        <div className="grid gap-6 md:grid-cols-[1fr_300px] lg:grid-cols-[1fr_320px]">
          <section className="min-w-0 rounded-xl border bg-card">
            <div role="toolbar" aria-label={t('createPdf.toolbar')} className="flex flex-wrap gap-1 border-b p-2">
              {tool(t('createPdf.h1'), <Heading1 />, () => cmd('formatBlock', 'h1'))}
              {tool(t('createPdf.h2'), <Heading2 />, () => cmd('formatBlock', 'h2'))}
              {tool(t('createPdf.para'), <Pilcrow />, () => cmd('formatBlock', 'p'))}
              {tool(t('createPdf.bold'), <Bold />, () => cmd('bold'))}
              {tool(t('createPdf.italic'), <Italic />, () => cmd('italic'))}
              {tool(t('createPdf.underline'), <Underline />, () => cmd('underline'))}
              {tool(t('createPdf.bullets'), <List />, () => cmd('insertUnorderedList'))}
              {tool(t('createPdf.numbers'), <ListOrdered />, () => cmd('insertOrderedList'))}
              {tool(t('createPdf.image'), <ImagePlus />, () => picker.current!.click())}
              <input ref={picker} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => { addImage(e.target.files?.[0]); e.target.value = '' }} />
            </div>
            <div className="relative">
              {empty && <p className="pointer-events-none absolute left-6 top-5 text-muted-foreground">{t('createPdf.placeholder')}</p>}
              <div
                ref={editor}
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline
                aria-label={t('createPdf.editor')}
                onInput={onInput}
                className="min-h-[60vh] p-6 outline-none [&_h1]:mb-3 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_img]:my-2 [&_img]:max-w-full [&_li]:ml-6 [&_ol]:list-decimal [&_p]:mb-2 [&_ul]:list-disc"
              />
            </div>
          </section>
          <aside className="h-fit min-w-0 space-y-4 rounded-xl border bg-card p-4 md:sticky md:top-20">
            <Segmented<'p' | 'l'> label={t('imageToPdf.orientation')} value={landscape ? 'l' : 'p'} onChange={(v) => setLandscape(v === 'l')}
              options={[{ value: 'p', label: t('imageToPdf.portrait') }, { value: 'l', label: t('imageToPdf.landscape') }]} />
            <p className="text-xs text-muted-foreground">{t('createPdf.about')}</p>
            {job.state.status === 'error' && <JobError error={job.state.error} />}
            <Button size="lg" className="w-full" disabled={empty} onClick={() => void create()}><FileDown /> {t('createPdf.action')}</Button>
            <Button variant="ghost" className="w-full" disabled={empty} onClick={() => { editor.current!.innerHTML = ''; onInput() }}>{t('createPdf.clear')}</Button>
          </aside>
        </div>
      )}
      {job.state.status === 'running' && <ProcessingOverlay onCancel={job.cancel} progress={job.state.progress} />}
    </div>
  )
}
