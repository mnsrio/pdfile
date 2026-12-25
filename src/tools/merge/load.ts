import { loadPdfFiles, type FileError, type LoadedPdf } from '@/lib/files'
import { disposeImage, loadImageFiles } from '@/lib/image/normalize'
import { docLoader } from '@/lib/office/load'
import { docToPdf } from '@/lib/office/to-pdf'
import { runInWorker } from '@/lib/worker-client'

/** `file` is what the user chose, `bytes` the PDF made from it. `skipped`: see docToPdf. */
export type MergeFile = LoadedPdf & { skipped?: number }

const loadDocs = docLoader()

async function convert(file: File): Promise<{ data: Uint8Array; skipped?: number } | FileError> {
  const { loaded: [doc], errors: [docError] } = await loadDocs([file])
  if (doc) {
    try { return await docToPdf(doc, 'auto') } catch { return { fileName: file.name, code: doc.kind === 'epub' ? 'epubInvalid' : 'officeInvalid' } }
  }
  if (docError.code !== 'wrongType') return docError
  const { loaded: images, errors: [imageError] } = await loadImageFiles([file])
  if (imageError) return imageError
  try {
    return { data: await runInWorker((api) => api.imagesToPdf(images.map((i) => i.image), { size: 'a4', orientation: 'auto', margin: 'small' })) }
  } catch { return { fileName: file.name, code: 'image' } } finally { images.forEach(disposeImage) }
}

/** Load PDFs as they are and turn documents and images into PDFs, keeping the order they came in. */
export async function loadMergeFiles(files: File[]): Promise<{ loaded: MergeFile[]; errors: FileError[] }> {
  const loaded: MergeFile[] = []
  const errors: FileError[] = []
  for (const file of files) {
    let pdf = file
    let skipped: number | undefined
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      const r = await convert(file)
      if ('code' in r) { errors.push(r); continue }
      skipped = r.skipped
      pdf = new File([r.data as BlobPart], file.name)
    }
    const r = await loadPdfFiles([pdf])
    loaded.push(...r.loaded.map((f) => ({ ...f, file, skipped })))
    errors.push(...r.errors)
  }
  return { loaded, errors }
}
