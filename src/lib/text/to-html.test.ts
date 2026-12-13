import { describe, expect, it } from 'vitest'
import { parseCsv, textKindOf, textToHtml } from './to-html'

describe('parseCsv', () => {
  it('handles quotes, escaped quotes and newlines in cells', () => {
    expect(parseCsv('ad,qeyd\n"Əli","dedi ""salam""\nsonra"\r\nVəli,ok\n')).toEqual([['ad', 'qeyd'], ['Əli', 'dedi "salam"\nsonra'], ['Vəli', 'ok']])
  })
  it('detects ; and tab delimiters', () => {
    expect(parseCsv('a;b;c\n1;2;3')).toEqual([['a', 'b', 'c'], ['1', '2', '3']])
    expect(parseCsv('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']])
  })
})

describe('textToHtml', () => {
  it('keeps paragraphs and line breaks of plain text, escaped', () => {
    expect(textToHtml('a <b>\nc\n\nd', 'txt', 't')).toContain('<p>a &lt;b&gt;<br>c</p><p>d</p>')
  })
  it('renders Markdown and shows raw HTML as text', () => {
    const h = textToHtml('# Başlıq\n\n**qalın** və *kursiv*\n\n- bir\n- iki\n\n<script>x</script>', 'md', 't')
    expect(h).toContain('<h1>Başlıq</h1>')
    expect(h).toContain('<strong>qalın</strong>')
    expect(h).toContain('<li>bir</li>')
    expect(h).not.toContain('<script>')
  })
  it('turns CSV into a table with a header row', () => {
    expect(textToHtml('ad,yaş\nAynur,30', 'csv', 't')).toContain('<thead><tr><th>ad</th><th>yaş</th></tr></thead><tbody><tr><td>Aynur</td><td>30</td></tr></tbody>')
  })
  it('picks the kind from the file name', () => expect(['a.md', 'b.CSV', 'c.txt', 'd.tsv'].map(textKindOf)).toEqual(['md', 'csv', 'txt', 'csv']))
})
