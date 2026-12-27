import { otherRole } from '../../shared/names.ts'
import type { StepId } from '../../shared/steps.ts'
import type { MemberFamily, T } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'

export type Next = { to: string; title: string; text: string; action: string }

/** Where a step is done, and why it is the one to do now. */
export function nextStep(step: 'invite' | StepId, family: MemberFamily, t: T): Next {
  const other = otherRole(family.role), partner = family.members[other]?.name ?? roleLabel(other, t)
  const line = (to: string, title: string, text: string, action: string): Next => ({ to, title, text, action })
  switch (step) {
    case 'invite': return line('/family', t('Invite your partner', 'Undang pasangan Anda'), t('Share a private link, so the two of you can build this together.', 'Bagikan tautan pribadi agar Anda berdua bisa menyusunnya bersama.'), t('Get the link', 'Ambil tautan'))
    case 'family': return line('/values', t('Choose what your family values', 'Pilih nilai yang dijunjung keluarga Anda'), t('Everything after this grows from your values. One is enough to begin.', 'Semua langkah berikutnya tumbuh dari nilai Anda. Satu nilai cukup untuk mulai.'), t('Choose values', 'Pilih nilai'))
    case 'vision': return line('/vision', t('Write your vision, or skip it for now', 'Tulis visi Anda, atau lewati dulu'), t('Say in one sentence where this journey should take you.', 'Katakan dalam satu kalimat ke mana perjalanan ini membawa Anda.'), t('Open the vision', 'Buka visi'))
    case 'missions': return line('/missions', t('Write your missions and submit them', 'Tulis misi Anda lalu kirim'), t('They stay private until you submit them.', 'Misi tetap pribadi sampai Anda mengirimnya.'), t('Open my missions', 'Buka misi saya'))
    case 'ready': return family.written.partner
      ? line('/ready', t('Both of you are ready. Review your missions together', 'Anda berdua siap. Tinjau misi bersama'), t('See them side by side, then decide what comes first.', 'Lihat berdampingan, lalu putuskan mana yang didahulukan.'), t('Start the review', 'Mulai tinjauan'))
      : line('/ready', t(`Waiting for ${partner} to submit`, `Menunggu ${partner} mengirim`), t('You can go on together as soon as both have submitted.', 'Anda bisa lanjut bersama begitu keduanya mengirim.'), t('See who is ready', 'Lihat siapa yang siap'))
    case 'compare': return line('/compare', t('Compare your missions', 'Bandingkan misi Anda'), t('Find what you share, and what to talk about.', 'Temukan yang sama, dan yang perlu dibicarakan.'), t('Compare', 'Bandingkan'))
    case 'review': return line('/review', t('Decide what comes first', 'Putuskan mana yang didahulukan'), t('Sort all missions on one board: must, want, could, later.', 'Urutkan semua misi di satu papan: harus, ingin, bisa, nanti.'), t('Open the board', 'Buka papan'))
    case 'plan': return line('/plan', t('Plan the years and publish', 'Rencanakan tahun demi tahun lalu terbitkan'), t('Give each mission its year. Once both confirm, it becomes your roadmap.', 'Beri setiap misi tahunnya. Setelah keduanya setuju, jadilah peta jalan Anda.'), t('Open the plan', 'Buka rencana'))
  }
}
