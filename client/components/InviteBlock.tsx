import { useRef, useState } from 'react'
import { otherRole } from '../../shared/names.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { Icon } from './Icon.tsx'
import { QrCode } from './QrCode.tsx'
import { useToast } from './Toast.tsx'

/** The share link: copy it, show it as a QR code, revoke it, or make a new one. */
export function InviteBlock() {
  const { t, date } = useLang()
  const { change } = useMe()
  const toast = useToast()
  const family = useFamily()
  const field = useRef<HTMLInputElement>(null)
  const [showQr, setShowQr] = useState(false)
  const { invitation } = family

  if (family.members[otherRole(family.role)]) {
    return <p className="ok-line"><i />{t('Both partners are in the family workspace.', 'Kedua pasangan sudah berada di ruang keluarga.')}</p>
  }
  const send = (method: string, done: string) => change('/family/invitation', method).then(
    () => toast(done), () => toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')))

  if (!invitation?.url) {
    const why = {
      declined: t('The last invitation was declined. You can share a new link.', 'Undangan terakhir ditolak. Anda bisa membagikan tautan baru.'),
      revoked: t('The last link was revoked.', 'Tautan terakhir dibatalkan.'),
      expired: t('The last link expired.', 'Tautan terakhir sudah kedaluwarsa.'),
      accepted: '', pending: '',
    }[invitation?.status ?? 'pending']
    return (
      <div className="invite">
        {why && <p className="warn-line">{why}</p>}
        <button className="btn ghost" onClick={() => send('POST', t('Share link created', 'Tautan undangan dibuat'))}>
          <Icon name="link" size={16} />{t('Create a share link', 'Buat tautan undangan')}
        </button>
      </div>
    )
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(invitation!.url!)
      toast(t('Link copied', 'Tautan disalin'))
    } catch {
      field.current?.focus()
      field.current?.select()
      toast(t('Select and copy the link', 'Pilih lalu salin tautannya'))
    }
  }
  return (
    <div className="invite">
      <div className="invite-live">
        <p className="cap"><Icon name="link" size={14} /> {t('Share link · expires', 'Tautan undangan · berakhir')} {date(invitation.expiresAt)}</p>
        <div className="inline share">
          <input ref={field} readOnly value={invitation.url} aria-label={t('Share link', 'Tautan undangan')} />
          <button className="btn sm" onClick={copy}>{t('Copy link', 'Salin tautan')}</button>
        </div>
        {showQr && <QrCode text={invitation.url} label={t('QR code of the share link', 'Kode QR tautan undangan')} />}
        <p className="quiet">{t('Send this link to your partner. If they already have a profile, their missions come with them into this family. You are notified first, so you can view and compare.', 'Kirim tautan ini ke pasangan Anda. Jika ia sudah punya profil, misinya ikut masuk ke keluarga ini. Anda diberi tahu lebih dulu, sehingga bisa melihat dan membandingkan.')}</p>
        <p className="btnrow">
          <button className="link" onClick={() => setShowQr(!showQr)}>{showQr ? t('Hide QR code', 'Sembunyikan kode QR') : t('Show QR code', 'Tampilkan kode QR')}</button>
          <button className="link" onClick={() => send('DELETE', t('Link revoked', 'Tautan dibatalkan'))}>{t('Revoke', 'Batalkan')}</button>
        </p>
      </div>
    </div>
  )
}
