import type { ReactNode } from 'react'

export function PageHead({ number, title, kicker, children }: { number?: string; title: string; kicker?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <h1>{number && <><span className="num">{number}</span><span className="dash">—</span></>}{title}</h1>
      {kicker && <p className="kicker">{kicker}</p>}
      {children && <p className="lede">{children}</p>}
    </header>
  )
}
