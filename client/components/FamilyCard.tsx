import { Link } from 'react-router'
import { familyName, valueName } from '../../shared/names.ts'
import type { GalleryCard } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { useLang } from '../lib/lang.tsx'
import { Avatar } from './Avatar.tsx'
import { FavoriteButton } from './FavoriteButton.tsx'
import { Icon } from './Icon.tsx'

export function FamilyCard({ card, own, favorite, onFavorite }: { card: GalleryCard; own?: boolean; favorite?: boolean; onFavorite?(): void }) {
  const { t } = useLang()
  const span = Math.max(1, card.horizonYear - card.startingYear)
  const missions = card.missionEnds.length
  const { wife, husband } = card.members
  return <div className="gcard-box">
    <Link className={`gcard ${own ? 'own' : ''}`} to={own ? '/journey' : `/f/${card.id}`}>
      <span className="g-thumb">
        <span className="g-over">{t('Family roadmap', 'Peta jalan keluarga')}</span>
        <b>{familyName(card.name, t)}</b>
        <span className="g-line" aria-hidden="true">
          {card.missionEnds.map((end, i) => <i key={i} style={{ left: `${Math.min(96, Math.max(2, ((end - card.startingYear) / span) * 100))}%` }} />)}
          <i className="end" />
        </span>
        <span className="g-years"><span>{card.startingYear}</span><span>{card.horizonYear}</span><span>∞</span></span>
      </span>
      <span className="g-top">
        <span className="duo">
          <Avatar role="wife" size="md" pending={!wife} label={wife?.name ?? roleLabel('wife', t)} />
          <Avatar role="husband" size="md" pending={!husband} label={husband?.name ?? roleLabel('husband', t)} />
        </span>
        <span className="g-who">
          <b>{[wife, husband].flatMap(m => m?.name ?? []).join(' & ')}</b>
          {(own || card.example) && <span className="cap">{own ? t('Your family', 'Keluarga Anda') : t('Example family', 'Keluarga contoh')}</span>}
          {!(wife && husband) && <span className="g-wait">{t('Waiting for the partner to join', 'Menunggu pasangan bergabung')}</span>}
        </span>
      </span>
      <span className="g-vision">{card.vision || t('No vision written yet.', 'Visi belum ditulis.')}</span>
      <span className="tagrow">
        {card.values.map(v => <span className="tag" key={v.id}>{valueName(v, t)}</span>)}
        {card.valueCount > card.values.length && <span className="tag">+{card.valueCount - card.values.length}</span>}
      </span>
      <span className="g-foot">
        <span>{card.published ? t(`${missions} mission${missions === 1 ? '' : 's'}`, `${missions} misi`) : t('Roadmap in progress', 'Peta jalan sedang disusun')}</span>
        <span>{own ? t('Open', 'Buka') : t('View roadmap', 'Lihat peta jalan')} <Icon name="arrow" size={14} /></span>
      </span>
    </Link>
    {onFavorite && <FavoriteButton name={familyName(card.name, t)} on={Boolean(favorite)} onClick={onFavorite} />}
  </div>
}
