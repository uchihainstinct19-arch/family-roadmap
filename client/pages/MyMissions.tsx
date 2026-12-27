import { Aside } from '../components/desk/Panel.tsx'
import { KeepPanel } from '../components/KeepPanel.tsx'
import { EmptyList, FlagTable, MissionList } from '../components/MissionList.tsx'
import { OwnValues } from '../components/OwnValues.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { useStartDialog } from '../components/StartDialog.tsx'
import { useDesk } from '../lib/desk.tsx'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'

/** The home of someone who writes missions before having a family. */
export function MyMissions() {
  const { t } = useLang()
  const { values, missions } = useMe().me!.own
  const start = useStartDialog()
  const { write, busy } = useDesk()

  return (
    <section className="page">
      <PageHead title={t('My missions', 'Misi saya')} kicker={t('must × want × can', 'harus × ingin × mampu')}>
        {t('Write what you want for your family in your own words. Only you can see this. Your missions come with you when you start a family or join one.', 'Tulis apa yang Anda inginkan untuk keluarga Anda dengan kata-kata sendiri. Hanya Anda yang bisa melihatnya. Misi Anda ikut saat Anda memulai keluarga atau bergabung.')}
      </PageHead>
      <div className="cols wide-left">
        <div className="col">
          <div className="sec-row">
            <h2 className="sec">{t('Missions', 'Misi')} · {missions.length}</h2>
            <button className="key sm" disabled={busy} onClick={write}>+ {t('New mission', 'Misi baru')}</button>
          </div>
          {missions.length ? <MissionList missions={missions} /> : <EmptyList />}
          <OwnValues values={values} />
        </div>
        <Aside>
          <FlagTable />
          <KeepPanel />
        </Aside>
      </div>
      <footer className="page-foot">
        <button className="btn" onClick={() => start.open()}>{t('Start our family', 'Mulai keluarga kami')}</button>
        <span className="why">{t('Did your partner already start one? Ask them for their share link.', 'Pasangan Anda sudah memulai? Minta tautan undangannya.')}</span>
      </footer>
    </section>
  )
}
