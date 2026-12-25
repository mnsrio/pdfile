/** Lower case without diacritics, so "sekil" finds "Şəkil". */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i')

const words = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** True when every word of the query starts a word in the text ("word" must not find "password"). */
export function matches(query: string, text: string) {
  const hay = words(text)
  return words(query).every((q) => hay.some((w) => w.startsWith(q)))
}
