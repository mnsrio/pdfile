import fontkit from '@pdf-lib/fontkit'
import { degrees, rgb, PDFButton, PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFSignature, PDFTextField, type PDFField } from 'pdf-lib'
import { loadPdf } from './load'
import { placeRect } from './geometry'

export type FieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'list' | 'other'
export type FieldValue = string | boolean | string[]
export type FieldInfo = {
  name: string
  type: FieldType
  value: FieldValue
  options?: string[]
  multiline?: boolean
  maxLength?: number
  readOnly: boolean
  page: number // first page the field appears on (-1 if unknown)
}

function typeOf(f: PDFField): FieldType {
  if (f instanceof PDFTextField) return 'text'
  if (f instanceof PDFCheckBox) return 'checkbox'
  if (f instanceof PDFRadioGroup) return 'radio'
  if (f instanceof PDFDropdown) return 'dropdown'
  if (f instanceof PDFOptionList) return 'list'
  return 'other'
}

/** List the form's fields with their current values, in page order. */
export async function readFields(bytes: Uint8Array): Promise<FieldInfo[]> {
  const doc = await loadPdf(bytes)
  const pages = doc.getPages().map((p) => p.ref)
  const out: FieldInfo[] = []
  for (const f of doc.getForm().getFields()) {
    if (f instanceof PDFButton || f instanceof PDFSignature) continue
    const type = typeOf(f)
    const w = f.acroField.getWidgets()[0]
    const pRef = w?.P()
    const page = pRef ? pages.findIndex((r) => r === pRef) : -1
    const info: FieldInfo = { name: f.getName(), type, value: '', readOnly: f.isReadOnly(), page }
    if (f instanceof PDFTextField) {
      info.value = f.getText() ?? ''
      info.multiline = f.isMultiline()
      info.maxLength = f.getMaxLength()
    } else if (f instanceof PDFCheckBox) info.value = f.isChecked()
    else if (f instanceof PDFRadioGroup) { info.value = f.getSelected() ?? ''; info.options = f.getOptions() }
    else if (f instanceof PDFDropdown) { info.value = f.getSelected()[0] ?? ''; info.options = f.getOptions() }
    else if (f instanceof PDFOptionList) { info.value = f.getSelected(); info.options = f.getOptions() }
    out.push(info)
  }
  return out.sort((a, b) => (a.page === -1 ? 1e9 : a.page) - (b.page === -1 ? 1e9 : b.page))
}

/**
 * Fill fields by name; `flatten` bakes the values into the page so they can't be changed.
 * Appearances use the embedded Noto Sans so Azerbaijani and Cyrillic text show correctly.
 */
export async function fillForm(bytes: Uint8Array, values: Record<string, FieldValue>, opts: { flatten: boolean }, fontBytes: Uint8Array): Promise<Uint8Array> {
  const doc = await loadPdf(bytes)
  doc.registerFontkit(fontkit)
  const font = await doc.embedFont(fontBytes, { subset: false })
  const form = doc.getForm()
  for (const [name, v] of Object.entries(values)) {
    const f = form.getFieldMaybe(name)
    if (!f || f.isReadOnly()) continue
    if (f instanceof PDFTextField && typeof v === 'string') {
      const max = f.getMaxLength()
      f.setText(max !== undefined ? v.slice(0, max) : v)
    } else if (f instanceof PDFCheckBox) {
      if (v) f.check(); else f.uncheck()
    } else if (f instanceof PDFRadioGroup && typeof v === 'string') {
      if (v) f.select(v); else f.clear()
    } else if (f instanceof PDFDropdown && typeof v === 'string') {
      if (v) f.select(v); else f.clear()
    } else if (f instanceof PDFOptionList && Array.isArray(v)) {
      if (v.length) f.select(v); else f.clear()
    }
  }
  form.updateFieldAppearances(font)
  if (opts.flatten) form.flatten({ updateFieldAppearances: false })
  return doc.save({ updateFieldAppearances: false })
}

export type NewField = { page: number; x: number; y: number; w: number; h: number; type: 'text' | 'checkbox' | 'dropdown'; name: string; options?: string[]; multiline?: boolean }

/**
 * Add empty form fields at visual boxes (points, top-left origin). Names are made unique;
 * appearances use the embedded font so Azerbaijani option text shows.
 */
export async function createFields(bytes: Uint8Array, fields: NewField[], fontBytes: Uint8Array): Promise<Uint8Array> {
  const doc = await loadPdf(bytes)
  doc.registerFontkit(fontkit)
  const font = await doc.embedFont(fontBytes, { subset: false })
  const form = doc.getForm()
  const taken = new Set(form.getFields().map((f) => f.getName()))
  const unique = (name: string) => {
    const base = name.trim().replace(/\./g, '_') || 'field'
    let n = base
    for (let i = 2; taken.has(n); i++) n = `${base}_${i}`
    taken.add(n)
    return n
  }
  const pages = doc.getPages()
  for (const f of fields) {
    const page = pages[f.page]
    if (!page) continue
    // pdf-lib turns the widget around (x, y) like a drawing, so placeRect's anchor fits.
    const p = placeRect(page.getCropBox(), page.getRotation().angle, f)
    const at = { x: p.x, y: p.y, width: p.width, height: p.height, rotate: degrees(p.angle), font, borderColor: rgb(0.4, 0.4, 0.4), borderWidth: 1 }
    const name = unique(f.name)
    if (f.type === 'text') {
      const t = form.createTextField(name)
      if (f.multiline) t.enableMultiline()
      t.addToPage(page, at)
    } else if (f.type === 'checkbox') {
      form.createCheckBox(name).addToPage(page, at)
    } else {
      const d = form.createDropdown(name)
      d.addOptions((f.options ?? []).map((o) => o.trim()).filter(Boolean))
      d.addToPage(page, at)
    }
  }
  form.updateFieldAppearances(font)
  return doc.save()
}
