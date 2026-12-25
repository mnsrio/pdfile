import type { Rotation } from '@/lib/pdf/organize'

type FileRef = { id: string; pageCount: number }
/** One page of the result: `file` is the id of the file it comes from. */
export type MergePage = { file: string; source: number; rotation: Rotation }

export const allPages = (files: readonly FileRef[]): MergePage[] =>
  files.flatMap((f) => Array.from({ length: f.pageCount }, (_, source) => ({ file: f.id, source, rotation: 0 as Rotation })))

/** After files were added or removed: drop pages of removed files, put pages of new ones at the end. */
export function syncPages(pages: MergePage[], before: readonly FileRef[], after: readonly FileRef[]): MergePage[] {
  const had = new Set(before.map((f) => f.id))
  const has = new Set(after.map((f) => f.id))
  return [...pages.filter((p) => has.has(p.file)), ...allPages(after.filter((f) => !had.has(f.id)))]
}

/** After files were reordered: whole files in that order; each keeps its own page order, turns and removals. */
export const groupByFile = (pages: MergePage[], files: readonly FileRef[]): MergePage[] =>
  files.flatMap((f) => pages.filter((p) => p.file === f.id))

export function isEdited(pages: MergePage[], files: readonly FileRef[]): boolean {
  const all = allPages(files)
  return pages.length !== all.length || pages.some((p, i) => p.file !== all[i].file || p.source !== all[i].source || p.rotation !== 0)
}
