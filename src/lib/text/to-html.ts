import { marked } from 'marked'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Split CSV/TSV text into rows; the delimiter (, ; tab) is the one most common in the first line. */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && !cell) quoted = true
    else if (c === delim) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

export type TextKind = 'txt' | 'md' | 'csv'
export const textKindOf = (name: string): TextKind => (/\.(md|markdown)$/i.test(name) ? 'md' : /\.(csv|tsv)$/i.test(name) ? 'csv' : 'txt')

/** Plain text, Markdown or CSV as HTML for the HTML → PDF layout. Raw HTML inside Markdown is shown as text. */
export function textToHtml(text: string, kind: TextKind, title: string): string {
  let body: string
  if (kind === 'md') {
    body = marked.parse(text, { async: false, gfm: true, breaks: false, renderer: Object.assign(new marked.Renderer(), { html: ({ text: h }: { text: string }) => esc(h) }) }) as string
  } else if (kind === 'csv') {
    const [head, ...rest] = parseCsv(text)
    const cells = (r: string[], tag: string) => `<tr>${r.map((c) => `<${tag}>${esc(c)}</${tag}>`).join('')}</tr>`
    body = head ? `<table><thead>${cells(head, 'th')}</thead><tbody>${rest.map((r) => cells(r, 'td')).join('')}</tbody></table>` : ''
  } else {
    body = text.replace(/\r\n?/g, '\n').split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body>${body}</body></html>`
}
