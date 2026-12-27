import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { ValuesEditor } from '../components/ValuesEditor.tsx'
import { useLang } from '../lib/lang.tsx'
import { SetupFoot } from './Step01.tsx'

/** What the family holds dear, by importance and urgency. Part of step 01. */
export function Values() {
  const { t } = useLang()
  return <>
    <StepStrip current="family" />
    <section className="page">
      <PageHead title={t('Family values', 'Nilai keluarga')} kicker={t('Importance × urgency', 'Kepentingan × kemendesakan')}>
        {t('Choose what you hold dear, then place each value by how much it matters and how soon.', 'Pilih apa yang Anda junjung, lalu letakkan setiap nilai menurut seberapa penting dan seberapa segera.')}
      </PageHead>
      <ValuesEditor />
      <SetupFoot />
    </section>
  </>
}
