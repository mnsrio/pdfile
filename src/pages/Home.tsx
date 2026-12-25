import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, ShieldCheck, type LucideIcon } from 'lucide-react'
import { cardKey, cards, groups, toolById, tools } from '@/tools/registry'
import { HowTo, useHowTo } from '@/components/tool/HowTo'
import { Input } from '@/components/ui/input'
import { matches } from '@/lib/search'

const gridClass = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'

function ToolCard({ path, icon: Icon, textKey }: { path: string; icon: LucideIcon; textKey: string }) {
  const { t } = useTranslation()
  return (
    <Link
      to={`/${path}`}
      className="block h-full rounded-xl border bg-card p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="inline-block rounded-lg bg-primary/10 p-2 text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="mt-3 font-semibold">{t(`${textKey}.title`)}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{t(`${textKey}.desc`)}</p>
    </Link>
  )
}

export default function Home() {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const q = query.trim()
  const { asked } = useHowTo('home')
  // Search looks at single tools, not cards, so "excel" leads straight to the right tab.
  const found = q ? tools.filter((x) => matches(q, `${t(`tools.${x.id}.title`)} ${t(`tools.${x.id}.desc`)}`)) : []
  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="py-10 text-center sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t('app.tagline')}</h1>
        <p className="mx-auto mt-4 inline-flex max-w-xl items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm">
          <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden />
          {t('app.privacy')}
        </p>
        <div role="search" className="relative mx-auto mt-6 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 pl-9"
            placeholder={t('home.searchHint')} aria-label={t('home.search')} />
        </div>
      </section>
      {asked && <div className="mx-auto mb-10 max-w-2xl"><HowTo name="home" /></div>}
      {q ? (
        <section className="mb-10" aria-labelledby="found">
          <h2 id="found" role="status" className="mb-3 text-sm font-semibold text-muted-foreground">
            {found.length ? t('home.found', { count: found.length }) : t('home.nothing')}
          </h2>
          <ul className={gridClass}>
            {found.map((x) => <li key={x.id}><ToolCard path={x.path} icon={x.icon} textKey={`tools.${x.id}`} /></li>)}
          </ul>
        </section>
      ) : groups.map((g) => (
        <section key={g} className="mb-10" aria-labelledby={`group-${g}`}>
          <h2 id={`group-${g}`} className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t(`groups.${g}`)}
          </h2>
          <ul className={gridClass}>
            {cards.filter((c) => c.group === g).map((c) => {
              const { path, icon } = toolById(c.modes[0])
              return <li key={c.id}><ToolCard path={path} icon={icon} textKey={cardKey(c)} /></li>
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
