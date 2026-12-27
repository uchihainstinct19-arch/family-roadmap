import { useNavigate } from 'react-router'
import { useToast } from '../components/Toast.tsx'
import { authClient } from './auth.ts'
import { useLang } from './lang.tsx'
import { useMe } from './me.tsx'
import { flushAll } from './save.ts'

/** Leaves this browser, after what was typed has been saved. */
export function useSignOut() {
  const { t } = useLang(), { refresh } = useMe(), toast = useToast(), navigate = useNavigate()
  return async () => {
    await flushAll()
    const { error } = await authClient.signOut().catch(() => ({ error: true }))
    if (error) { toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')); return }
    await refresh().catch(() => {})
    navigate('/gallery')
  }
}
