import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as Comlink from 'comlink'
import { ArrowDown, ArrowUp, Play, Plus, X } from 'lucide-react'
import { ToolShell } from '@/components/tool/ToolShell'
import { FileCard } from '@/components/tool/FileCard'
import { PositionPicker } from '@/components/tool/PositionPicker'
import { PasswordInput } from '@/components/tool/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { useToolFiles } from '@/hooks/useToolFiles'
import { throwIfAborted, useJob } from '@/hooks/useJob'
import { runInWorker } from '@/lib/worker-client'
import { loadFont } from '@/lib/fonts'
import { outputName } from '@/lib/download'
import type { Step, StepOp } from '@/lib/pdf/workflow'

const SAVED = 'pdfile-workflow'
const OPS: StepOp[] = ['nup', 'rotate', 'pageNumbers', 'watermark', 'flatten', 'metadata', 'compress', 'protect']
const DEFAULTS: Record<StepOp, Step> = {
  rotate: { op: 'rotate', angle: 90 },
  pageNumbers: { op: 'pageNumbers', position: 'bottom-center', template: '{n}' },
  watermark: { op: 'watermark', text: '', opacity: 0.3 },
  nup: { op: 'nup', perSheet: 2 },
  flatten: { op: 'flatten' },
  metadata: { op: 'metadata' },
  compress: { op: 'compress', level: 'medium' },
  protect: { op: 'protect', password: '' },
}
// Passwords are never saved with the workflow.
const load = (): Step[] => { try { return (JSON.parse(localStorage.getItem(SAVED) ?? '[]') as Step[]).filter((s) => s.op in DEFAULTS) } catch { return [] } }
const save = (steps: Step[]) => { try { localStorage.setItem(SAVED, JSON.stringify(steps.map((s) => (s.op === 'protect' ? { ...s, password: '' } : s)))) } catch { /* private mode */ } }
const ready = (s: Step) => (s.op === 'watermark' ? !!s.text.trim() : s.op === 'protect' ? !!s.password : s.op === 'pageNumbers' ? s.template.includes('{n}') : true)

export default function WorkflowTool() {
  const { t } = useTranslation()
  const files = useToolFiles({ multiple: true })
  const job = useJob()
  const [steps, setSteps] = useState<Step[]>(load)
  const [adding, setAdding] = useState<StepOp>('compress')
  useEffect(() => save(steps), [steps])

  const set = (i: number, s: Step) => setSteps((list) => list.map((x, k) => (k === i ? s : x)))
  const move = (i: number, d: -1 | 1) => setSteps((list) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l })

  const run = () =>
    job.run('workflow.zip', async (signal, progress) => {
      const font = await loadFont()
      const results = []
      for (const [i, f] of files.files.entries()) {
        throwIfAborted(signal)
        const data = await runInWorker((api) => api.runWorkflow(f.bytes, steps, font, Comlink.proxy((p: number) => progress((i + p) / files.files.length))), signal)
        results.push({ name: outputName(f.file.name, 'processed'), data })
      }
      return { results, note: t('workflow.done', { files: results.length, steps: steps.length }) }
    })

  const options = (s: Step, i: number) => {
    switch (s.op) {
      case 'rotate': return <Segmented<string> label={t('workflow.angle')} value={String(s.angle)} onChange={(v) => set(i, { ...s, angle: Number(v) as 90 | 180 | 270 })} options={['90', '180', '270'].map((v) => ({ value: v, label: `${v}°` }))} />
      case 'nup': return <Segmented<string> label={t('nup.perSheet')} value={String(s.perSheet)} onChange={(v) => set(i, { ...s, perSheet: Number(v) as 2 | 4 })} options={['2', '4'].map((v) => ({ value: v, label: v }))} />
      case 'compress': return <Segmented label={t('workflow.level')} value={s.level} onChange={(v) => set(i, { ...s, level: v })} options={(['low', 'medium', 'high'] as const).map((v) => ({ value: v, label: t(`workflow.levels.${v}`) }))} />
      case 'pageNumbers': return (
        <div className="flex items-start gap-3">
          <PositionPicker value={s.position} onChange={(position) => set(i, { ...s, position })} />
          <div className="flex-1 space-y-1">
            <Label htmlFor={`tpl${i}`}>{t('workflow.template')}</Label>
            <Input id={`tpl${i}`} value={s.template} onChange={(e) => set(i, { ...s, template: e.target.value })} />
            <p className="text-xs text-muted-foreground">{t('workflow.templateHint')}</p>
          </div>
        </div>
      )
      case 'watermark': return (
        <div className="space-y-1">
          <Label htmlFor={`wm${i}`}>{t('workflow.watermarkText')}</Label>
          <Input id={`wm${i}`} value={s.text} onChange={(e) => set(i, { ...s, text: e.target.value })} placeholder={t('workflow.watermarkPlaceholder')} />
        </div>
      )
      case 'protect': return (
        <div className="space-y-1">
          <Label htmlFor={`pw${i}`}>{t('workflow.password')}</Label>
          <PasswordInput id={`pw${i}`} value={s.password} onChange={(e) => set(i, { ...s, password: e.target.value })} />
        </div>
      )
      default: return null
    }
  }

  return (
    <ToolShell
      toolId="workflow"
      multiple
      files={files}
      job={job}
      workspace={<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{files.files.map((f) => <FileCard key={f.id} pdf={f} onRemove={() => files.remove(f.id)} />)}</div>}
      options={
        <>
          <p className="text-sm font-medium">{t('workflow.steps')}</p>
          {!steps.length && <p className="text-xs text-muted-foreground">{t('workflow.empty')}</p>}
          <ol className="space-y-2">
            {steps.map((s, i) => (
              <li key={i} className="space-y-2 rounded-lg border p-2">
                <div className="flex items-center gap-1">
                  <span className="flex-1 text-sm font-medium">{i + 1}. {t(`workflow.ops.${s.op}`)}</span>
                  <Button variant="ghost" size="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('workflow.up')}><ArrowUp /></Button>
                  <Button variant="ghost" size="icon" disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label={t('workflow.down')}><ArrowDown /></Button>
                  <Button variant="ghost" size="icon" onClick={() => setSteps((l) => l.filter((_, k) => k !== i))} aria-label={t('workflow.remove')}><X /></Button>
                </div>
                {options(s, i)}
              </li>
            ))}
          </ol>
          <div className="flex gap-2">
            <select aria-label={t('workflow.add')} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm" value={adding} onChange={(e) => setAdding(e.target.value as StepOp)}>
              {OPS.map((op) => <option key={op} value={op}>{t(`workflow.ops.${op}`)}</option>)}
            </select>
            <Button variant="outline" onClick={() => setSteps((l) => [...l, DEFAULTS[adding]])}><Plus /> {t('workflow.add')}</Button>
          </div>
          {steps.some((s) => s.op === 'protect') && steps[steps.length - 1].op !== 'protect' && <p className="text-xs text-muted-foreground">{t('workflow.protectLast')}</p>}
          <p className="text-xs text-muted-foreground">{t('workflow.saved')}</p>
          <Button size="lg" className="w-full" disabled={!steps.length || !steps.every(ready)} onClick={() => void run()}><Play /> {t('workflow.action')}</Button>
        </>
      }
    />
  )
}
