import { useToast } from '../components/Toast.tsx'
import { useLang } from './lang.tsx'
import { useMe } from './me.tsx'
import { sendHeld } from './save.ts'

/** Takes the submitted missions back as private drafts. */
export function useReopen() {
  const { t } = useLang(), { change } = useMe(), toast = useToast()
  return () => {
    change('/missions/reopen', 'POST').then(() => {
      sendHeld()
      toast(t('Your missions are private drafts again', 'Misi Anda kembali menjadi draf pribadi'))
    }, () => toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')))
  }
}
