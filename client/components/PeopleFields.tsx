import { otherRole } from '../../shared/names.ts'
import type { Role } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { Avatar } from './Avatar.tsx'
import { SavedField } from './SavedField.tsx'
import { useToast } from './Toast.tsx'

/** Who is in the family: my name, my partner's until they join, and which of the two I am. */
export function PeopleFields() {
  const { t } = useLang()
  const { change } = useMe()
  const toast = useToast()
  const family = useFamily()
  const me = family.role, partner = otherRole(me), joined = family.members[partner]
  const field = (role: Role, name: string, key: 'myName' | 'partnerName') => (
    <SavedField name={key} label={roleLabel(role, t)} value={name} maxLength={30} refused={t('Type a name.', 'Isi sebuah nama.')}
      placeholder={role === me ? t('Your name', 'Nama Anda') : t('Your partner’s name', 'Nama pasangan Anda')}
      save={v => change('/family', 'PATCH', { [key]: v })} />
  )
  const swap = () => change('/family/swap-role', 'POST').catch(() => toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')))

  return <>
    <div className="member">
      <Avatar role={me} size="md" label="" />
      {field(me, family.members[me]!.name, 'myName')}
      <span className="cap st">{t('You', 'Anda')}</span>
    </div>
    <div className={`member ${joined ? '' : 'pending'}`}>
      <Avatar role={partner} size="md" pending={!joined} label="" />
      {joined
        ? <div className="field"><span>{roleLabel(partner, t)}</span><p className="fact">{joined.name}</p></div>
        : field(partner, family.partnerName, 'partnerName')}
      <span className="cap st">{joined ? t('Joined', 'Bergabung') : family.invitation?.status === 'pending' ? t('Invited', 'Diundang') : t('Not invited yet', 'Belum diundang')}</span>
    </div>
    {!joined && (
      <p className="quiet">
        {t('You are setting this family up as the', 'Anda menyiapkan keluarga ini sebagai')} {roleLabel(me, t).toLowerCase()}.{' '}
        <button className="link" onClick={swap}>{t('I am the', 'Saya')} {roleLabel(partner, t).toLowerCase()}</button>
      </p>
    )}
  </>
}
