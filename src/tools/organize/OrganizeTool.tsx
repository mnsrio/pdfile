import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FileOutput, FilePlus, LayoutGrid, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { ToolShell } from '@/components/tool/ToolShell'
import { SortableGrid } from '@/components/tool/SortableGrid'
import { PageTile } from '@/components/tool/PageTile'
import { Alert } from '@/components/tool/Alerts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useToolFiles } from '@/hooks/useToolFiles'
import { useJob } from '@/hooks/useJob'
import type { PageOp, Rotation } from '@/lib/pdf/organize'
import { formatRanges, parseRanges, rangesToIndices } from '@/lib/pdf/ranges'
import { runInWorker } from '@/lib/worker-client'
import { outputName } from '@/lib/download'
import { cn } from '@/lib/utils'

type Item = PageOp & { key: string }
let keySeq = 0
const nextKey = () => `k${keySeq++}`
const toOps = (items: Item[]): PageOp[] => items.map(({ source, rotation }) => ({ source, rotation }))
const initial = (n: number): Item[] => Array.from({ length: n }, (_, i) => ({ key: nextKey(), source: i, rotation: 0 }))

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="rounded-md bg-background/95 p-1.5 shadow ring-1 ring-border hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4"
    >
      {children}
    </button>
  )
}

/** Reorder, rotate, delete and extract pages. Also opens at /remove-pages, /extract-pages and /rotate. */
export default function OrganizeTool() {
  const { t } = useTranslation()
  const files = useToolFiles({ multiple: false })
  const job = useJob()
  const pdf = files.files[0]
  const [items, setItems] = useState<Item[]>([])
  const [forPdf, setForPdf] = useState<string>()
  const [lastWarning, setLastWarning] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  /** Text in the range field while it is being typed; otherwise the field shows the selection. */
  const [draft, setDraft] = useState<string | null>(null)
  const [separate, setSeparate] = useState(false)

  const select = (keys: Iterable<string>) => { setSelected(new Set(keys)); setDraft(null) }
  const load = () => { setItems(pdf ? initial(pdf.pageCount) : []); setLastWarning(false); select([]) }

  if (pdf?.id !== forPdf) {
    setForPdf(pdf?.id)
    load()
  }

  const chosen = items.flatMap((it, i) => (selected.has(it.key) ? [i] : []))
  const typed = draft?.trim() ? parseRanges(draft, items.length) : null
  const rangeError = typed && !typed.ok ? t(`split.errors.${typed.error}`, { max: items.length }) : undefined
  const onRanges = (value: string) => {
    const p = value.trim() ? parseRanges(value, items.length) : null
    if (!p) select([])
    else if (p.ok) select(rangesToIndices(p.ranges).map((i) => items[i].key))
    setDraft(value)
  }
  const toggle = (key: string) => select(selected.has(key) ? [...selected].filter((k) => k !== key) : [...selected, key])

  const update = (key: string, f: (it: Item) => Item | null) => {
    setDraft(null)
    setItems((prev) => {
      const next = prev.flatMap((it) => { if (it.key !== key) return [it]; const r = f(it); return r ? [r] : [] })
      if (next.length === 0) { setLastWarning(true); return prev }
      setLastWarning(false)
      return next
    })
  }
  const turned = (it: Item, by: 90 | 270): Item => ({ ...it, rotation: ((it.rotation + by) % 360) as Rotation })
  /** Turns the selected pages, or all of them when none is selected. */
  const rotateMany = (by: 90 | 270) => setItems((prev) => prev.map((it) => (!chosen.length || selected.has(it.key) ? turned(it, by) : it)))
  const removeSelected = () => { setItems((prev) => prev.filter((it) => !selected.has(it.key))); select([]) }
  const insertBlankAfter = (key: string) => {
    setDraft(null)
    setItems((prev) => {
      const i = prev.findIndex((it) => it.key === key)
      return [...prev.slice(0, i + 1), { key: nextKey(), source: 'blank', rotation: 0 }, ...prev.slice(i + 1)]
    })
  }

  const apply = () =>
    job.run(outputName(pdf.file.name, 'organized', 'zip'), async (signal) => {
      // Only turned pages: change them in place, which keeps bookmarks and form fields.
      const inPlace = items.length === pdf.pageCount && items.every((it, i) => it.source === i)
      const data = await runInWorker((api) => (inPlace
        ? api.rotateEach(pdf.bytes, items.map((it) => it.rotation))
        : api.organizePdf(pdf.bytes, toOps(items))), signal)
      return [{ name: outputName(pdf.file.name, 'organized'), data }]
    })

  const extract = () =>
    job.run(outputName(pdf.file.name, 'pages', 'zip'), async (signal) => {
      const data = await runInWorker((api) => api.organizePdf(pdf.bytes, toOps(chosen.map((i) => items[i]))), signal)
      if (!separate) return [{ name: outputName(pdf.file.name, 'extracted'), data }]
      const parts = await runInWorker((api) => api.splitPdf(data, chosen.map((_, i) => ({ start: i, end: i }))), signal)
      return parts.map((part, k) => ({ name: outputName(pdf.file.name, `${chosen[k] + 1}`), data: part }))
    })

  return (
    <ToolShell
      toolId="organize"
      multiple={false}
      files={files}
      job={job}
      workspace={
        pdf && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-auto text-sm text-muted-foreground">{t('organize.hint')}</p>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => select(items.map((it) => it.key))}>{t('common.selectAll')}</Button>
                <Button variant="ghost" size="sm" onClick={() => select([])}>{t('common.clearSelection')}</Button>
              </div>
            </div>
            <SortableGrid
              items={items}
              getId={(it) => it.key}
              getLabel={(it, i) => (it.source === 'blank' ? `${i + 1}: ${t('organize.blank')}` : t('common.page', { n: i + 1 }))}
              onReorder={(next) => { setItems(next); setDraft(null) }}
              className="grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2"
              render={(it, idx) => (
                <div className="group relative cursor-grab active:cursor-grabbing">
                  {it.source === 'blank' ? (
                    <button type="button" role="checkbox" aria-checked={selected.has(it.key)} aria-label={`${idx + 1}: ${t('organize.blank')}`} onClick={() => toggle(it.key)}
                      className={cn('flex w-full flex-col items-center gap-1 rounded-xl border-2 bg-card p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected.has(it.key) ? 'border-primary bg-primary/5' : 'border-transparent')}>
                      <span className="flex aspect-square w-[130px] items-center justify-center">
                        <span className="flex h-[92%] w-[65%] items-center justify-center bg-white text-xs text-neutral-400 shadow-sm ring-1 ring-black/10"
                          style={{ transform: it.rotation ? `rotate(${it.rotation}deg)` : undefined }}>
                          {t('organize.blank')}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">{idx + 1}</span>
                    </button>
                  ) : (
                    <PageTile pdf={pdf} pageIndex={it.source} rotation={it.rotation} label={idx + 1}
                      selected={selected.has(it.key)} onToggle={() => toggle(it.key)} />
                  )}
                  <div className="absolute inset-x-0 top-2 flex justify-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <IconBtn label={t('organize.rotate')} onClick={() => update(it.key, (x) => turned(x, 90))}><RotateCw /></IconBtn>
                    <IconBtn label={t('organize.insertBlank')} onClick={() => insertBlankAfter(it.key)}><FilePlus /></IconBtn>
                    <IconBtn label={t('organize.delete')} onClick={() => update(it.key, () => null)}><Trash2 /></IconBtn>
                  </div>
                </div>
              )}
            />
          </>
        )
      }
      options={
        <>
          <p className="truncate text-sm font-medium" title={pdf?.file.name}>{pdf?.file.name}</p>
          <p className="text-sm text-muted-foreground">{t('common.pages', { count: items.length })}</p>
          {lastWarning && <Alert kind="warning">{t('organize.lastPage')}</Alert>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => rotateMany(270)}><RotateCcw /> {t(chosen.length ? 'organize.selectedLeft' : 'organize.allLeft')}</Button>
            <Button variant="outline" onClick={() => rotateMany(90)}><RotateCw /> {t(chosen.length ? 'organize.selectedRight' : 'organize.allRight')}</Button>
          </div>
          <div className="space-y-3 rounded-xl border p-3">
            <div className="space-y-2">
              <Label htmlFor="sel-ranges">{t('organize.ranges')}</Label>
              <Input id="sel-ranges" value={draft ?? formatRanges(chosen)} onChange={(e) => onRanges(e.target.value)} placeholder={t('common.rangePlaceholder')}
                aria-invalid={!!rangeError} aria-describedby={rangeError ? 'sel-err' : undefined} />
              {rangeError && <p id="sel-err" className="text-sm text-destructive">{rangeError}</p>}
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {chosen.length ? t('common.selected', { count: chosen.length }) : t('organize.noneSelected')}
            </p>
            <Button variant="outline" className="w-full" disabled={!chosen.length || chosen.length === items.length || !!rangeError} onClick={removeSelected}>
              <Trash2 /> {t('organize.removeSelected')}
            </Button>
            <Button variant="outline" className="w-full" disabled={!chosen.length || !!rangeError} onClick={() => void extract()}>
              <FileOutput /> {t('organize.extractSelected')}
            </Button>
            <div className="flex items-center gap-3">
              <Switch id="separate" checked={separate} onCheckedChange={setSeparate} />
              <Label htmlFor="separate" className="leading-snug">{t('organize.separate')}</Label>
            </div>
          </div>
          <Button variant="outline" className="w-full" onClick={load}>
            <RotateCcw /> {t('organize.reset')}
          </Button>
          <Button size="lg" className="w-full" disabled={items.length === 0} onClick={() => void apply()}>
            <LayoutGrid /> {t('organize.action')}
          </Button>
        </>
      }
    />
  )
}
