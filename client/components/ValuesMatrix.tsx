import { valueName } from '../../shared/names.ts'
import type { PublicValue } from '../../shared/types.ts'
import { QUADRANTS, quadrantInfo } from '../../shared/vocabulary.ts'
import { useLang } from '../lib/lang.tsx'
import { Icon } from './Icon.tsx'

type Edit = { selected: string | null; onSelect(id: string): void }

/** A value that can be dragged, or selected to change it with buttons. */
export function ValueChip({ value, edit }: { value: PublicValue; edit: Edit }) {
  const { t } = useLang()
  const on = edit.selected === value.id
  return <button className={`vchip ${on ? 'sel' : ''}`} data-drag={value.id} aria-pressed={on} onClick={() => edit.onSelect(value.id)}>{valueName(value, t)}</button>
}

/** The values by importance and urgency. With `edit`, squares take what is dropped on them. */
export function ValuesMatrix({ values, edit }: { values: PublicValue[]; edit?: Edit }) {
  const { t } = useLang()
  return (
    <div className={`mx ${edit ? 'edit' : ''}`}>
      <div className="mx-y" aria-hidden="true"><span>{t('Low', 'Rendah')}</span><b>{t('Importance', 'Kepentingan')}</b><span>{t('High', 'Tinggi')}</span></div>
      <div className="mx-grid">
        {QUADRANTS.map(q => {
          const info = quadrantInfo(q, t), here = values.filter(v => v.quadrant === q)
          return (
            <section key={q} className={`mx-q mx-${q}`} data-drop={edit && q} aria-label={`${info.title}. ${info.position}`}>
              <header><Icon name={info.icon} size={22} /><h3>{info.title}</h3><p>{info.position}</p></header>
              <div className="mx-chips">
                {here.map(v => (edit ? <ValueChip key={v.id} value={v} edit={edit} /> : <span className="vchip" key={v.id}>{valueName(v, t)}</span>))}
                {!here.length && <span className="mx-hint">{edit ? t('Drop a value here', 'Letakkan nilai di sini') : '—'}</span>}
              </div>
              <p className="mx-n">{info.note}</p>
            </section>
          )
        })}
        <p className="mx-bubble">
          {t('Don’t ask “What is urgent?”', 'Jangan bertanya “Apa yang mendesak?”')}<br />{t('Ask “What matters most to us?”', 'Tanyakan “Apa yang paling berarti bagi kita?”')}
        </p>
      </div>
      <div className="mx-x" aria-hidden="true"><span>{t('Urgent', 'Mendesak')}</span><b>{t('Urgency', 'Kemendesakan')}</b><span>{t('Not urgent', 'Tidak mendesak')}</span></div>
    </div>
  )
}
