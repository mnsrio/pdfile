import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { howToStore } from '@/lib/howto'

/** `visible`: not switched off. `asked`: the info button was pressed while this page was open. */
export function useHowTo(name: string) {
  const { hidden, opened } = useSyncExternalStore(howToStore.subscribe, howToStore.get)
  const [before] = useState(opened)
  // The GIFs are not kept for offline use.
  const visible = navigator.onLine && !hidden.includes(name)
  return { visible, asked: visible && opened > before }
}

/** Animated how-to with a "don't show again" button. */
export function HowTo({ name }: { name: string }) {
  const { t } = useTranslation()
  const { asked } = useHowTo(name)
  const [failed, setFailed] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const { opened } = howToStore.get()
  useEffect(() => { if (asked) ref.current?.scrollIntoView({ block: 'center' }) }, [asked, opened])
  if (failed) return null
  return (
    <figure ref={ref} className="overflow-hidden rounded-2xl border bg-card">
      <img src={`${import.meta.env.BASE_URL}howto/${name}.gif`} alt={t('howTo.alt')} width={960} height={660} onError={() => setFailed(true)} className="h-auto w-full bg-accent" />
      <figcaption className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <span className="text-sm font-medium">{t('howTo.title')}</span>
        <Button variant="ghost" size="sm" onClick={() => howToStore.hide(name)}><EyeOff /> {t('howTo.hide')}</Button>
      </figcaption>
    </figure>
  )
}
