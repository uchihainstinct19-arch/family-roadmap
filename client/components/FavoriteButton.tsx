import { useLang } from '../lib/lang.tsx'
import { Icon } from './Icon.tsx'

export function FavoriteButton({ name, on, onClick }: { name: string; on: boolean; onClick(): void }) {
  const { t } = useLang()
  const label = on ? t(`Remove ${name} from favorites`, `Hapus ${name} dari favorit`) : t(`Add ${name} to favorites`, `Tambahkan ${name} ke favorit`)
  return <button className={`fav ${on ? 'on' : ''}`} aria-label={label} title={label} onClick={onClick}><Icon name="heart" size={20} /></button>
}
