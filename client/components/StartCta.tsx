import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { useLang } from '../lib/lang.tsx'
import { Icon } from './Icon.tsx'
import { useStartDialog } from './StartDialog.tsx'

/** The floating invitation: appears after scrolling, and moves to the centre when the page ends. */
export function StartCta() {
  const { t } = useLang()
  const start = useStartDialog()
  const { pathname } = useLocation()
  const [place, setPlace] = useState('')

  useEffect(() => {
    const sync = () => {
      const max = document.documentElement.scrollHeight - innerHeight
      setPlace(scrollY > 140 && max > 240 ? (scrollY >= max - 48 ? 'on center' : 'on') : '')
    }
    sync()
    // The page also grows without scrolling, when cards arrive or a year opens.
    const grown = new ResizeObserver(sync)
    grown.observe(document.body)
    addEventListener('scroll', sync, { passive: true })
    addEventListener('resize', sync)
    document.body.classList.add('has-cta')
    return () => {
      grown.disconnect()
      removeEventListener('scroll', sync)
      removeEventListener('resize', sync)
      document.body.classList.remove('has-cta')
    }
  }, [pathname])

  return (
    <button className={`start-cta ${place}`} onClick={() => start.open()} tabIndex={place ? 0 : -1} aria-hidden={!place}>
      {t('Let’s start yours', 'Ayo mulai milik Anda')}<Icon name="arrow" size={16} />
    </button>
  )
}
