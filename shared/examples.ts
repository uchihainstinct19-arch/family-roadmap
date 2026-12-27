import type { Flag, PublicFamily, PublicMission, Quadrant, T } from './types.ts'
import { PRESET_VALUES } from './vocabulary.ts'

/** by, flag, title, starts after n years, takes n years, value indexes, category, outcome, milestones [after, title, done], extras */
type Row = [
  by: 'w' | 'h', flag: Flag, title: string, at: number, years: number, values: number[], category: string, outcome: string,
  milestones: [after: number, title: string, done: boolean][], extra?: Partial<PublicMission>,
]
type Example = {
  id: string; name: string; who: [wife: string | null, husband: string | null]; since: number; horizon: number
  title: string; vision: string; rests: number[]; values: [presetKey: string, quadrant: Quadrant][]; missions: Row[]
}

const WEIGHTS = {
  must: { must: 9, want: 6, can: 7 },
  want: { must: 4, want: 9, can: 6 },
  can: { must: 4, want: 6, can: 8 },
}
const COLUMN = { must: 'must', want: 'want', can: 'could' } as const

/** Invented families, labelled as examples, so the gallery is never empty. */
export function exampleFamilies(t: T): PublicFamily[] {
  const now = new Date().getFullYear()
  return rows(t).map(f => {
    const id = `example-${f.id}`
    const value = (i: number) => `${id}-v${i}`
    return {
      id, example: true, name: { auto: false, text: f.name }, startingYear: f.since,
      members: { wife: member(f.who[0]), husband: member(f.who[1]) },
      vision: { title: f.title, statement: f.vision, horizonYear: f.horizon, valueIds: f.rests.map(value) },
      values: f.values.map(([presetKey, quadrant], i) => ({ id: value(i), presetKey, quadrant, name: PRESET_VALUES.find(p => p.key === presetKey)!.en })),
      missions: f.missions.map(([by, flag, title, at, years, values, category, outcome, milestones, extra], i): PublicMission => ({
        id: `${id}-m${i}`, by: by === 'w' ? 'wife' : 'husband', shared: false, title, description: '', category, flag, ...WEIGHTS[flag],
        startYear: f.since + at, years, column: COLUMN[flag], valueIds: values.map(value), outcome,
        status: milestones.every(s => s[2]) ? 'done' : f.since + at <= now ? 'active' : 'planned',
        milestones: milestones.map(([after, title, done], j) => ({ id: `${id}-m${i}-s${j}`, title, after, done })),
        ...extra,
      })),
      // A roadmap is published once both have confirmed it.
      version: f.who.every(Boolean) ? { number: 1, publishedAt: '2026-12-01T00:00:00.000Z' } : null,
    }
  })
}

const member = (name: string | null) => (name ? { name } : null)

function rows(t: T): Example[] {
  return [
    {
      id: 'santoso', name: t('The Santoso Family', 'Keluarga Santoso'), who: ['Maya', 'Adi'], since: 2025, horizon: 2045,
      title: t('A home that grows people', 'Rumah yang menumbuhkan'),
      vision: t('Build a loving family that grows together, lives with purpose, contributes to others, and creates a meaningful legacy.', 'Membangun keluarga yang penuh kasih, bertumbuh bersama, hidup dengan tujuan, berbagi bagi sesama, dan meninggalkan warisan yang bermakna.'), rests: [0,1,2,5],
      values: [['faith', 'do'], ['love', 'do'], ['togetherness', 'do'], ['education', 'plan'], ['financialResponsibility', 'plan'], ['generosity', 'plan'], ['health', 'share'], ['adventure', 'later']],
      missions: [
        ['w', 'must', t('Raise children who love learning', 'Membesarkan anak yang cinta belajar'), 0, 15, [3,0], 'education', t('Each child finishes school curious, capable and kind.', 'Setiap anak lulus dengan rasa ingin tahu, cakap, dan baik hati.'),
          [[1, t('Choose a school we both believe in', 'Memilih sekolah yang kami berdua yakini'), true], [8, t('Education fund fully started', 'Dana pendidikan berjalan penuh'), false], [15, t('First child enters university', 'Anak pertama masuk universitas'), false]],
          { description: t('Choose schools carefully, read together every week, and save early so that cost never decides what our children can study.', 'Memilih sekolah dengan cermat, membaca bersama tiap minggu, dan menabung sejak dini agar biaya tidak membatasi pilihan anak.'), must: 9, want: 7, can: 6, status: 'active', shared: true }],
        ['w', 'must', t('Sunday is family day', 'Minggu adalah hari keluarga'), 0, 1, [2,1,0], 'family', t('A weekly rhythm the children can count on.', 'Ritme mingguan yang bisa diandalkan anak-anak.'),
          [[0, t('Protect Sundays in both calendars', 'Menjaga hari Minggu di kedua kalender'), true], [1, t('One full year of unbroken Sundays', 'Setahun penuh tanpa melewatkan Minggu'), true]],
          { description: t('One day each week with worship, a shared meal and no work.', 'Satu hari tiap minggu untuk ibadah, makan bersama, dan tanpa pekerjaan.'), must: 8, want: 8, can: 9, status: 'done' }],
        ['h', 'must', t('Be debt-free and secure', 'Bebas utang dan aman'), 0, 3, [4], 'finance', t('No consumer debt and six months of living costs set aside.', 'Tanpa utang konsumtif dan dana darurat enam bulan tersedia.'),
          [[0, t('Agree one family budget', 'Menyepakati satu anggaran keluarga'), true], [1, t('Clear the car loan', 'Melunasi cicilan mobil'), true], [3, t('Emergency fund complete', 'Dana darurat terpenuhi'), false]],
          { description: t('Clear what we owe and build a reserve before we take on anything bigger.', 'Melunasi kewajiban dan membangun cadangan sebelum mengambil hal yang lebih besar.'), must: 10, want: 6, can: 7, status: 'active' }],
        ['h', 'want', t('Build our family home', 'Membangun rumah keluarga'), 2, 3, [2,4], 'home', t('A home we own, with a table big enough for everyone.', 'Rumah milik sendiri, dengan meja yang cukup untuk semua.'),
          [[0, t('Financial preparation', 'Persiapan keuangan'), false], [1, t('Property research', 'Mencari lokasi'), false], [2, t('Construction', 'Pembangunan'), false], [3, t('Move in', 'Pindah rumah'), false]],
          { description: t('A house with room for grandparents and guests, close to school and church.', 'Rumah dengan ruang untuk kakek-nenek dan tamu, dekat sekolah dan gereja.'), must: 5, want: 9, can: 5, status: 'planned' }],
        ['w', 'want', t('See the world together', 'Menjelajah dunia bersama'), 4, 3, [2,1], 'travel', t('Shared memories the children will retell.', 'Kenangan bersama yang akan diceritakan ulang oleh anak-anak.'),
          [[1, t('First trip abroad as a family', 'Perjalanan pertama ke luar negeri'), false], [3, t('A month travelling together', 'Sebulan bepergian bersama'), false]],
          { description: t('Travel while the children still want to travel with us.', 'Bepergian selagi anak-anak masih ingin ikut bersama kami.'), must: 2, want: 9, can: 5, status: 'planned' }],
        ['h', 'want', t('Give generously, every year', 'Memberi dengan murah hati, setiap tahun'), 1, 19, [5,0], 'service', t('Giving is a habit our children inherit.', 'Memberi menjadi kebiasaan yang diwarisi anak-anak.'),
          [[0, t('Set a giving share in the budget', 'Menetapkan porsi berbagi dalam anggaran'), true], [9, t('Fund a first scholarship', 'Membiayai beasiswa pertama'), false], [19, t('A family foundation the children run', 'Yayasan keluarga yang dikelola anak-anak'), false]],
          { description: t('Set aside a share of what we earn for church, family and people we will never meet.', 'Menyisihkan sebagian penghasilan untuk gereja, keluarga, dan orang yang tak pernah kami temui.'), must: 6, want: 8, can: 7, status: 'active' }],
        ['w', 'can', t('A healthy rhythm at home', 'Ritme sehat di rumah'), 1, 2, [6], 'health', t('Exercise and check-ups are routine for all four of us.', 'Olahraga dan periksa kesehatan menjadi rutinitas kami berempat.'),
          [[0, t('Walk together three mornings a week', 'Jalan pagi bersama tiga kali seminggu'), true], [2, t('Yearly check-ups become routine', 'Periksa kesehatan tahunan jadi rutin'), false]],
          { description: t('Move more, cook more, and stop treating check-ups as optional.', 'Lebih banyak bergerak, lebih sering memasak, dan rutin periksa kesehatan.'), must: 5, want: 6, can: 8, status: 'active' }],
        ['h', 'can', t('Start a family business', 'Memulai usaha keluarga'), 6, 4, [4,5], 'career', t('A business that supports one salary and can employ others.', 'Usaha yang menopang satu penghasilan dan membuka lapangan kerja.'),
          [[0, t('Test one idea on weekends', 'Menguji satu ide di akhir pekan'), false], [2, t('First paying customers', 'Pelanggan pertama'), false], [4, t('Business supports one salary', 'Usaha menopang satu penghasilan'), false]],
          { description: t('Turn what we are good at into something the family owns.', 'Mengubah keahlian kami menjadi sesuatu yang dimiliki keluarga.'), must: 3, want: 7, can: 6, status: 'planned' }],
      ],
    },
    {
      id: 'wijaya', name: t('The Wijaya Family', 'Keluarga Wijaya'), who: ['Rina', 'Dimas'], since: 2024, horizon: 2050,
      title: t('Leave it better', 'Tinggalkan lebih baik'),
      vision: t('A family that prays together, works honestly and leaves every place better than we found it.', 'Keluarga yang berdoa bersama, bekerja jujur, dan meninggalkan setiap tempat lebih baik dari sebelumnya.'), rests: [0, 1],
      values: [['faith', 'do'], ['integrity', 'do'], ['education', 'plan'], ['generosity', 'plan'], ['health', 'share']],
      missions: [
        ['h', 'must', t('Own our home without debt', 'Memiliki rumah tanpa utang'), 0, 8, [1], 'home', t('The house is ours, with nothing owed.', 'Rumah menjadi milik kami, tanpa utang.'),
          [[1, t('Agree the monthly amount', 'Menyepakati jumlah bulanan'), true], [5, t('Half paid', 'Lunas separuh'), false], [8, t('Final payment', 'Pembayaran terakhir'), false]]],
        ['w', 'must', t('See three children through university', 'Mengantar tiga anak sampai lulus kuliah'), 2, 20, [2,0], 'education', t('All three graduate without debt.', 'Ketiganya lulus tanpa utang.'),
          [[4, t('Education savings for each child', 'Tabungan pendidikan tiap anak'), false], [12, t('First child enrols', 'Anak pertama mendaftar'), false]]],
        ['w', 'want', t('A pilgrimage together', 'Berziarah bersama'), 3, 4, [0], 'faith', t('All five of us go, and come back changed.', 'Kami berlima berangkat, dan pulang dengan hati baru.'),
          [[3, t('Save the full cost', 'Menabung seluruh biaya'), false]]],
        ['h', 'can', t('Open a small bakery', 'Membuka toko roti kecil'), 9, 4, [3,1], 'career', t('A shop that pays its own way and feeds the neighbours.', 'Toko yang mandiri dan mengenyangkan tetangga.'),
          [[1, t('Sell at the weekend market', 'Berjualan di pasar akhir pekan'), false]]],
      ],
    },
    {
      id: 'hartono', name: t('The Hartono Family', 'Keluarga Hartono'), who: ['Sari', 'Budi'], since: 2026, horizon: 2046,
      title: t('The house everyone comes back to', 'Rumah tempat semua pulang'),
      vision: t('Stay close across three generations, and make our home the place everyone comes back to.', 'Tetap dekat lintas tiga generasi, dan menjadikan rumah tempat semua orang pulang.'), rests: [0, 1],
      values: [['togetherness', 'do'], ['love', 'do'], ['health', 'plan'], ['adventure', 'later']],
      missions: [
        ['w', 'must', t('Care for our parents at home', 'Merawat orang tua di rumah'), 0, 10, [1,0], 'family', t('Our parents grow old among family.', 'Orang tua kami menua di tengah keluarga.'),
          [[0, t('Prepare the ground-floor room', 'Menyiapkan kamar lantai bawah'), true], [2, t('Share the care between siblings', 'Berbagi peran merawat dengan saudara'), false]]],
        ['h', 'want', t('One family trip every year', 'Satu perjalanan keluarga setiap tahun'), 1, 19, [0,3], 'travel', t('Twenty trips the grandchildren will remember.', 'Dua puluh perjalanan yang dikenang para cucu.'),
          [[1, t('First trip, close to home', 'Perjalanan pertama, dekat rumah'), false], [10, t('A trip across the islands', 'Perjalanan lintas pulau'), false]]],
        ['h', 'can', t('Run a half marathon together', 'Lari setengah maraton bersama'), 0, 2, [2], 'health', t('Both of us cross the line.', 'Kami berdua mencapai garis akhir.'),
          [[1, t('Ten kilometres without stopping', 'Sepuluh kilometer tanpa berhenti'), false]]],
        ['w', 'want', t('Sunday lunch for the whole family', 'Makan siang Minggu untuk seluruh keluarga'), 0, 1, [0,1], 'family', t('A table that is full every week.', 'Meja yang penuh setiap minggu.'),
          [[0, t('Start with once a month', 'Mulai dari sebulan sekali'), true], [1, t('Every Sunday', 'Setiap hari Minggu'), false]]],
      ],
    },
    {
      id: 'siregar', name: t('The Siregar Family', 'Keluarga Siregar'), who: ['Maria', 'Jonathan'], since: 2025, horizon: 2060,
      title: t('Something that outlives us', 'Sesuatu yang melampaui usia kami'),
      vision: t('Build something that outlives us: children of good character and a business that serves our town.', 'Membangun sesuatu yang melampaui usia kami: anak-anak berkarakter baik dan usaha yang melayani kota kami.'), rests: [0, 1],
      values: [['integrity', 'do'], ['financialResponsibility', 'do'], ['generosity', 'plan'], ['personalGrowth', 'plan'], ['togetherness', 'share']],
      missions: [
        ['h', 'must', t('Six months of savings', 'Tabungan enam bulan'), 0, 2, [1], 'finance', t('A reserve that lets us sleep.', 'Cadangan yang membuat kami tenang.'),
          [[0, t('One budget for the household', 'Satu anggaran rumah tangga'), true], [2, t('Reserve complete', 'Cadangan terpenuhi'), false]]],
        ['w', 'must', t('Dinner at one table, every night', 'Makan malam satu meja, setiap malam'), 0, 1, [4], 'family', t('No screens, one table, every night.', 'Tanpa layar, satu meja, setiap malam.'),
          [[1, t('A full year kept', 'Setahun penuh terjaga'), true]]],
        ['h', 'want', t('Grow the family workshop to ten staff', 'Mengembangkan bengkel keluarga hingga sepuluh karyawan'), 3, 12, [0,1], 'career', t('Ten people earn an honest living with us.', 'Sepuluh orang mencari nafkah yang jujur bersama kami.'),
          [[2, t('Hire the first two', 'Merekrut dua orang pertama'), false], [8, t('Open a second site', 'Membuka lokasi kedua'), false]]],
        ['w', 'want', t('Fund a village scholarship', 'Membiayai beasiswa desa'), 10, 15, [2], 'service', t('One student a year, for as long as we can.', 'Satu siswa per tahun, selama kami mampu.'),
          [[1, t('First student chosen', 'Siswa pertama terpilih'), false]]],
        ['w', 'can', t('Both finish a master’s degree', 'Keduanya lulus magister'), 2, 6, [3], 'education', t('Two degrees, taken in turns.', 'Dua gelar, ditempuh bergantian.'),
          [[3, t('First degree finished', 'Gelar pertama selesai'), false]]],
      ],
    },
    {
      id: 'tan', name: t('The Tan Family', 'Keluarga Tan'), who: ['Grace', 'Daniel'], since: 2027, horizon: 2047,
      title: t('Simply, freely, together', 'Sederhana, lapang, bersama'),
      vision: t('Live simply, give freely, and see the world while the children still want to come along.', 'Hidup sederhana, memberi dengan lapang, dan menjelajah dunia selagi anak-anak masih ingin ikut.'), rests: [0, 1],
      values: [['faith', 'do'], ['generosity', 'do'], ['adventure', 'plan'], ['financialResponsibility', 'share']],
      missions: [
        ['h', 'must', t('Pay off the apartment', 'Melunasi apartemen'), 0, 9, [3], 'home', t('A home with no payments left.', 'Rumah tanpa cicilan tersisa.'),
          [[4, t('Half way', 'Separuh jalan'), false], [9, t('Paid in full', 'Lunas'), false]]],
        ['w', 'want', t('A year abroad as a family', 'Setahun tinggal di luar negeri'), 6, 2, [2], 'travel', t('The children speak about it for the rest of their lives.', 'Anak-anak menceritakannya seumur hidup.'),
          [[1, t('Choose the country', 'Memilih negara'), false]]],
        ['w', 'can', t('Learn a third language together', 'Belajar bahasa ketiga bersama'), 1, 3, [2], 'education', t('We can order dinner and argue politely.', 'Kami bisa memesan makanan dan berdebat dengan sopan.'),
          [[1, t('A lesson every week', 'Satu pelajaran tiap minggu'), false]]],
        ['h', 'want', t('Give a tenth, every year', 'Menyisihkan sepersepuluh, setiap tahun'), 0, 20, [1,0], 'service', t('Giving comes first in the budget.', 'Berbagi menjadi pos pertama dalam anggaran.'),
          [[0, t('Set it up from the first salary', 'Memulainya sejak gaji pertama'), false]]],
      ],
    },
    {
      id: 'lestari', name: t('The Lestari Family', 'Keluarga Lestari'), who: ['Ayu', null], since: 2027, horizon: 2052,
      title: t('A door that stays open', 'Pintu yang selalu terbuka'),
      vision: t('Build a calm home where everyone is heard, and where there is always room for one more at the table.', 'Membangun rumah yang teduh, tempat setiap orang didengar, dan selalu ada satu kursi lagi di meja makan.'), rests: [0, 1],
      values: [['love', 'do'], ['togetherness', 'do'], ['health', 'plan'], ['generosity', 'plan']],
      missions: [],
    },
  ]
}
