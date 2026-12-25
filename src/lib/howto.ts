import { cards, toolById } from '@/tools/registry'

const KEY = 'pdfile-howto-hidden'
const read = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }

/** `opened` counts presses of the header's info button: pages show their how-to again when it grows. */
let state = { hidden: read(), opened: 0 }
const listeners = new Set<() => void>()
function set(next: typeof state) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state.hidden)) } catch { /* private mode: lasts until reload */ }
  listeners.forEach((l) => l())
}

export const howToStore = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } },
  hide: (name: string) => set({ ...state, hidden: [...new Set([...state.hidden, name])] }),
  openAll: () => set({ hidden: [], opened: state.opened + 1 }),
}

/** Name of a tool's GIF in public/howto. Tools that open the same screen, and all PDF → File tabs, share one. */
export function howToName(toolId: string) {
  const card = cards.find((c) => c.modes.includes(toolId) || c.aliases?.includes(toolId))!
  if (card.id === 'pdfToFile') return 'pdf-to-file'
  return toolById(card.aliases?.includes(toolId) ? card.modes[0] : toolId).path
}
