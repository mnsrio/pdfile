import { loadPdf } from './load'
import { addPageNumbers, addWatermark, rotateEach } from './stamp'
import { compressPdf, type CompressLevel, type ImageEncoder } from './compress'
import { writeMetadata, type Metadata } from './inspect'
import { flattenPdf } from './flatten'
import { nupPdf } from './nup'
import { protectPdf } from './security'
import type { Position } from './constants'

/** One step of a workflow: an existing tool with the options that matter, the rest at defaults. */
export type Step =
  | { op: 'rotate'; angle: 90 | 180 | 270 }
  | { op: 'pageNumbers'; position: Position; template: string }
  | { op: 'watermark'; text: string; opacity: number }
  | { op: 'nup'; perSheet: 2 | 4 }
  | { op: 'flatten' }
  | { op: 'metadata' }
  | { op: 'compress'; level: CompressLevel }
  | { op: 'protect'; password: string }

export type StepOp = Step['op']

const EMPTY: Metadata = { title: '', author: '', subject: '', keywords: '', creator: '', producer: '', created: '', modified: '' }
const all = async (bytes: Uint8Array) => Array.from({ length: (await loadPdf(bytes)).getPageCount() }, (_, i) => i)

/** Steps in the order they run: encryption always last, or later steps could not open the file. */
export const ordered = (steps: Step[]) => [...steps.filter((s) => s.op !== 'protect'), ...steps.filter((s) => s.op === 'protect')]

/** Run the steps one after another on one PDF. */
export async function runWorkflow(bytes: Uint8Array, steps: Step[], fontBytes: Uint8Array, encode: ImageEncoder, progress?: (f: number) => void): Promise<Uint8Array> {
  const list = ordered(steps)
  let cur = bytes
  for (const [k, s] of list.entries()) {
    switch (s.op) {
      case 'rotate': cur = await rotateEach(cur, (await all(cur)).map(() => s.angle)); break
      case 'pageNumbers': cur = await addPageNumbers(cur, { indices: await all(cur), position: s.position, template: s.template, start: 1, fontSize: 11, margin: 28, color: '#000000' }, fontBytes); break
      case 'watermark': cur = await addWatermark(cur, { indices: await all(cur), text: s.text, fontSize: 60, color: '#888888', opacity: s.opacity, angle: 45, layout: 'center' }, fontBytes); break
      case 'nup': cur = await nupPdf(cur, { perSheet: s.perSheet, paper: 'A4', orientation: 'auto', margin: 18, gap: 10, border: false, order: 'rows' }); break
      case 'flatten': cur = (await flattenPdf(cur, { forms: true, annotations: true, javascript: true }, fontBytes)).bytes; break
      case 'metadata': cur = await writeMetadata(cur, EMPTY, { removeAll: true }); break
      case 'compress': cur = (await compressPdf(cur, s.level, encode, (f) => progress?.((k + f) / list.length))).bytes; break
      case 'protect': cur = await protectPdf(cur, { userPassword: s.password }); break
    }
    progress?.((k + 1) / list.length)
  }
  return cur
}
