import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckSquare, ChevronDown, TextCursorInput, Trash2 } from 'lucide-react'
import { ToolShell } from '@/components/tool/ToolShell'
import { PagePreview } from '@/components/tool/PagePreview'
import { BoxLayer, type LayerItem } from '@/components/tool/BoxLayer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Segmented } from '@/components/ui/segmented'
import { useToolFiles } from '@/hooks/useToolFiles'
import { useJob } from '@/hooks/useJob'
import { newId } from '@/lib/files'
import { runInWorker } from '@/lib/worker-client'
import { loadFont } from '@/lib/fonts'
import { outputName } from '@/lib/download'
import type { NewField } from '@/lib/pdf/forms'

type Kind = NewField['type']
type Field = LayerItem & Omit<NewField, 'x' | 'y' | 'w' | 'h'>
const ICON = { text: TextCursorInput, checkbox: CheckSquare, dropdown: ChevronDown }

export default function FormCreateTool() {
  const { t } = useTranslation()
  const files = useToolFiles({ multiple: false })
  const job = useJob()
  const pdf = files.files[0]
  const [fields, setFields] = useState<Field[]>([])
  const [kind, setKind] = useState<Kind>('text')
  const [pageIndex, setPageIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const sel = fields.find((f) => f.id === selected)
  const update = (id: string, patch: Partial<Field>) => setFields((s) => s.map((f) => (f.id === id ? { ...f, ...patch } : f)))

  const create = (r: { x: number; y: number; w: number; h: number }) => {
    const id = newId()
    const n = fields.filter((f) => f.type === kind).length + 1
    // A click (tiny box) gets a sensible default size.
    const size = kind === 'checkbox' ? { w: 16, h: 16 } : { w: Math.max(r.w, 120), h: Math.max(r.h, 22) }
    setFields((s) => [...s, { id, page: pageIndex, x: r.x, y: r.y, ...size, type: kind, name: `${t(`formCreate.kind.${kind}`)} ${n}`, options: kind === 'dropdown' ? [] : undefined }])
    setSelected(id)
  }

  const save = () =>
    job.run(outputName(pdf.file.name, 'form'), async (signal) => {
      const font = await loadFont()
      const list: NewField[] = fields.map(({ id: _id, ...f }) => f)
      const data = await runInWorker((api) => api.createFields(pdf.bytes, list, font), signal)
      return { results: [{ name: outputName(pdf.file.name, 'form'), data }], note: t('formCreate.done', { count: fields.length }) }
    })

  const [forId, setForId] = useState<string | undefined>()
  if (pdf?.id !== forId) { setForId(pdf?.id); setFields([]); setPageIndex(0); setSelected(null) }

  return (
    <ToolShell
      toolId="formCreate"
      multiple={false}
      files={files}
      job={job}
      workspace={pdf && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{t('formCreate.drawHint')}</p>
          <PagePreview
            pdf={pdf}
            maxWidth={900}
            page={pageIndex}
            onPage={(i) => { setPageIndex(i); setSelected(null) }}
            overlay={(size) => (
              <BoxLayer
                items={fields.filter((f) => f.page === pageIndex)}
                scale={size.scale}
                page={size}
                selected={selected}
                onSelect={setSelected}
                minSize={2}
                onChange={(id, r) => update(id, r)}
                onCreate={create}
                onDelete={(id) => { setFields((s) => s.filter((f) => f.id !== id)); setSelected(null) }}
                keepAspect={(f) => f.type === 'checkbox'}
                label={(f) => f.name}
                boxClass={() => 'border border-primary bg-primary/10'}
                render={(f) => { const I = ICON[f.type]; return <span className="flex h-full items-center gap-1 overflow-hidden px-1 text-[10px] text-primary"><I className="size-3 shrink-0" aria-hidden />{f.type !== 'checkbox' && f.name}</span> }}
              />
            )}
          />
        </div>
      )}
      options={
        <>
          <Segmented<Kind> label={t('formCreate.newField')} value={kind} onChange={setKind}
            options={(['text', 'checkbox', 'dropdown'] as const).map((k) => ({ value: k, label: t(`formCreate.kind.${k}`) }))} />
          {sel ? (
            <div className="space-y-3 rounded-xl border p-3">
              <div className="space-y-1">
                <Label htmlFor="fname">{t('formCreate.name')}</Label>
                <Input id="fname" value={sel.name} onChange={(e) => update(sel.id, { name: e.target.value })} />
              </div>
              {sel.type === 'dropdown' && (
                <div className="space-y-1">
                  <Label htmlFor="fopts">{t('formCreate.options')}</Label>
                  <Input id="fopts" value={(sel.options ?? []).join(', ')} placeholder={t('formCreate.optionsPlaceholder')}
                    onChange={(e) => update(sel.id, { options: e.target.value.split(',') })} />
                </div>
              )}
              {sel.type === 'text' && (
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="fmulti">{t('formCreate.multiline')}</Label>
                  <Switch id="fmulti" checked={!!sel.multiline} onCheckedChange={(v) => update(sel.id, { multiline: v })} />
                </div>
              )}
              <Button variant="outline" size="sm" onClick={() => { setFields((s) => s.filter((f) => f.id !== sel.id)); setSelected(null) }}>
                <Trash2 /> {t('formCreate.remove')}
              </Button>
            </div>
          ) : <p className="text-xs text-muted-foreground">{t('formCreate.selectHint')}</p>}
          <p className="text-sm">{t('formCreate.count', { count: fields.length })}</p>
          <Button size="lg" className="w-full" disabled={!fields.length || fields.some((f) => f.type === 'dropdown' && !f.options?.some((o) => o.trim()))} onClick={() => void save()}>
            {t('formCreate.action')}
          </Button>
        </>
      }
    />
  )
}
