import type { ReactNode } from 'react'

export function SectionHead({ number, title, kicker, children }: { number: string; title: string; kicker: string; children?: ReactNode }) {
  return (
    <header className="sect-head">
      <div><h2><span className="num">{number}</span><span className="dash">—</span>{title}</h2><p className="kicker">{kicker}</p></div>
      {children}
    </header>
  )
}
