import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cards, toolById } from '@/tools/registry'
import { cn } from '@/lib/utils'

/** Files on their way from one tab to the next, in memory only. */
let handover: File[] = []
export function takeHandover() {
  const files = handover
  handover = []
  return files
}

/** Tabs between the tools that share a home page card. Each tab is a real page with its own link. */
export function ModeTabs({ toolId, getFiles }: { toolId: string; getFiles: () => File[] }) {
  const { t } = useTranslation()
  const card = cards.find((c) => c.modes.length > 1 && c.modes.includes(toolId))
  if (!card) return null
  return (
    <nav aria-label={t('common.modes')} className="mt-4 inline-flex max-w-full flex-wrap justify-center gap-1 rounded-lg bg-muted p-1">
      {card.modes.map((id) => (
        <Link
          key={id}
          to={`/${toolById(id).path}`}
          aria-current={id === toolId ? 'page' : undefined}
          onClick={(e) => {
            // Opening in a new tab or window leaves this page, and its files, as they are.
            if (id === toolId || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            handover = card.keepFiles === false ? [] : getFiles()
          }}
          className={cn(
            'rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            id === toolId ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t(`modes.${id}`)}
        </Link>
      ))}
    </nav>
  )
}
