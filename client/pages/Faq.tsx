import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Confirm } from '../components/Confirm.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { useToast } from '../components/Toast.tsx'
import { api } from '../lib/api.ts'
import { authClient } from '../lib/auth.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { flushAll } from '../lib/save.ts'

/** What people ask before they trust the app with their family. Every sentence has to stay true: `server/test/forget.test.ts` watches some of them. */
export function Faq() {
  const { t } = useLang(), { hash } = useLocation()
  useEffect(() => {
    const asked = hash && document.getElementById(hash.slice(1))
    if (asked instanceof HTMLDetailsElement) { asked.open = true; asked.scrollIntoView() }
  }, [hash])
  return (
    <section className="page faq">
      <PageHead title={t('Questions and answers', 'Tanya jawab')}>{t('What happens to what you write here, and what you can do about it.', 'Apa yang terjadi dengan yang Anda tulis di sini, dan apa yang bisa Anda lakukan.')}</PageHead>
      <details className="panel" id="share" open>
        <summary><h2>{t('Do you sell or share our data?', 'Apakah data kami dijual atau dibagikan?')}</h2></summary>
        <p>{t('No. We never sell your data, and we never share it with advertisers or data brokers. The app has no ads and no outside trackers.', 'Tidak. Kami tidak pernah menjual data Anda, dan tidak pernah membagikannya kepada pengiklan atau pedagang data. Aplikasi ini tidak memuat iklan maupun pelacak dari luar.')}</p>
        <p>{t('Two kinds of companies help run the app and handle data only for that: the one that hosts it, and the one that emails login codes, which gets your email address and the code. If you choose to sign in with Google or Facebook, they know that you signed in here.',
          'Dua jenis perusahaan membantu menjalankan aplikasi ini dan mengolah data hanya untuk itu: penyedia server, dan pengirim email kode masuk, yang menerima alamat email Anda dan kodenya. Jika Anda memilih masuk dengan Google atau Facebook, mereka tahu Anda masuk di sini.')}</p>
      </details>
      <details className="panel" id="see">
        <summary><h2>{t('Who can see our roadmap?', 'Siapa yang bisa melihat peta jalan kami?')}</h2></summary>
        <p>{t('Everyone can see it while your family is shown in the gallery: the family name, first names, vision, values and published missions. You can hide it at any time on the Family page.',
          'Semua orang bisa melihatnya selama keluarga Anda tampil di galeri: nama keluarga, nama depan, visi, nilai, dan misi yang sudah terbit. Anda bisa menyembunyikannya kapan saja di halaman Keluarga.')}</p>
        <p>{t('Your missions stay private until you submit them. Notes, discussions, drafts and your email address are never shown to visitors.', 'Misi Anda tetap pribadi sampai Anda mengirimnya. Catatan, diskusi, draf, dan alamat email Anda tidak pernah ditampilkan kepada pengunjung.')}</p>
      </details>
      <details className="panel" id="delete">
        <summary><h2>{t('Can I have my data deleted?', 'Bisakah data saya dihapus?')}</h2></summary>
        <Deletion />
      </details>
      <details className="panel" id="count">
        <summary><h2>{t('Do you track visitors?', 'Apakah pengunjung dilacak?')}</h2></summary>
        <p>{t('We count how many people visit, which website they came from, and which public roadmaps are opened or copied. There is no cookie for this, and we do not store who you are. A key that changes every day keeps us from recognising anyone the next day.',
          'Kami menghitung jumlah pengunjung, situs asal mereka, serta peta jalan publik mana yang dibuka atau disalin. Tidak ada cookie untuk ini, dan kami tidak menyimpan siapa Anda. Kunci yang berganti setiap hari membuat kami tidak bisa mengenali siapa pun keesokan harinya.')}</p>
        <p>{t('When you sign in, a cookie keeps you signed in. That login also remembers the internet address and browser it was made with, for security, until it ends or you delete your data.',
          'Saat Anda masuk, sebuah cookie menjaga Anda tetap masuk. Login itu juga mencatat alamat internet dan peramban yang dipakai, demi keamanan, sampai login berakhir atau Anda menghapus data.')}</p>
      </details>
    </section>
  )
}

function Deletion() {
  const { t } = useLang(), { me, refresh } = useMe(), toast = useToast(), navigate = useNavigate()
  const [asking, setAsking] = useState(false), [busy, setBusy] = useState(false)
  const family = me?.family, partner = family && family.members[family.role === 'wife' ? 'husband' : 'wife']?.name

  async function remove() {
    setBusy(true)
    try {
      await flushAll()
      await api('/me', 'DELETE')
    } catch {
      setBusy(false)
      toast(t('Nothing was deleted. Try again.', 'Tidak ada yang terhapus. Coba lagi.'))
      return
    }
    await authClient.signOut().catch(() => {})
    // How the app looks is no data about them, and the page should not change its language now.
    for (const key of Object.keys(localStorage)) if (!['lang', 'theme', 'sidebar'].includes(key)) localStorage.removeItem(key)
    sessionStorage.clear()
    await refresh().catch(() => {})
    navigate('/gallery')
    toast(t('Your data is deleted', 'Data Anda sudah dihapus'))
  }

  return <>
    <p>{t('Yes, at any time and without asking us. It happens at once and cannot be undone. Your login, name, missions and notes are deleted.', 'Bisa, kapan saja dan tanpa meminta kepada kami. Penghapusan langsung terjadi dan tidak bisa dibatalkan. Login, nama, misi, dan catatan Anda dihapus.')}</p>
    <p>{t('If your partner has joined, they keep the family, their own missions and the missions that belong to you both. The published roadmap comes down. If you are alone, the whole family is deleted. Copies that others made of your public roadmap stay theirs; the names of your members are not copied.',
      'Jika pasangan Anda sudah bergabung, keluarga, misinya sendiri, dan misi milik berdua tetap ada padanya. Peta jalan yang sudah terbit diturunkan. Jika Anda sendirian, seluruh keluarga dihapus. Salinan peta jalan publik Anda yang dibuat orang lain tetap milik mereka; nama anggota keluarga Anda tidak ikut disalin.')}</p>
    {me
      ? <p className="btnrow"><button className="btn danger" disabled={busy} onClick={() => setAsking(true)}>{t('Delete my data', 'Hapus data saya')}</button></p>
      : <p className="quiet">{t('Sign in first, or use the browser you started with. The button to delete your data then appears here.', 'Masuk dulu, atau gunakan peramban yang Anda pakai saat memulai. Tombol untuk menghapus data akan muncul di sini.')}</p>}
    {asking && (
      <Confirm title={t('Delete all your data?', 'Hapus semua data Anda?')} yes={t('Delete for good', 'Hapus permanen')} danger onYes={remove} onClose={() => setAsking(false)}>
        <p>{partner
          ? t(`Your login, name, missions and notes are deleted now. ${partner} keeps the family. This cannot be undone.`, `Login, nama, misi, dan catatan Anda dihapus sekarang. ${partner} tetap menyimpan keluarga ini. Ini tidak bisa dibatalkan.`)
          : family
            ? t('Your login, your missions and the whole family are deleted now. This cannot be undone.', 'Login, misi, dan seluruh keluarga Anda dihapus sekarang. Ini tidak bisa dibatalkan.')
            : t('Your login and your missions are deleted now. This cannot be undone.', 'Login dan misi Anda dihapus sekarang. Ini tidak bisa dibatalkan.')}</p>
      </Confirm>
    )}
  </>
}
