import { useTranslation } from 'react-i18next'
import { ShieldCheck } from 'lucide-react'

export function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="mt-16 border-t">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
        <p className="text-balance"><ShieldCheck className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />{t('app.privacy')}</p>
        <p className="text-balance">{t('app.footer')}</p>
      </div>
    </footer>
  )
}
