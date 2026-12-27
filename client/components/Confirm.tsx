import { useEffect, useRef, type ReactNode } from 'react'
import { useLang } from '../lib/lang.tsx'

/** Asks before something that cannot be taken back, or that others will see. */
export function Confirm({ title, yes, danger, onYes, onClose, children }: { title: string; yes: string; danger?: boolean; onYes(): void; onClose(): void; children: ReactNode }) {
  const { t } = useLang(), box = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!box.current!.open) box.current!.showModal() }, [])
  return (
    <dialog ref={box} className="modal-box small" aria-label={title} onClose={onClose} onClick={e => { if (e.target === e.currentTarget) box.current!.close() }}>
      <h2>{title}</h2>
      {children}
      <div className="btnrow end">
        <button className="btn ghost" onClick={() => box.current!.close()}>{t('Cancel', 'Batal')}</button>
        <button className={`btn ${danger ? 'danger' : ''}`} onClick={() => { box.current!.close(); onYes() }}>{yes}</button>
      </div>
    </dialog>
  )
}
