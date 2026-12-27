import { Link } from 'react-router'
import { stepStates, type StepId } from '../../shared/steps.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily } from '../lib/me.tsx'
import { nextStep } from '../lib/next.ts'
import { Icon } from './Icon.tsx'

/** Shown on a step that is still closed: what it waits for, and the way there. */
export function Locked({ children }: { children: string }) {
  const { t } = useLang(), family = useFamily()
  const open = stepStates(family).filter(s => s.state === 'open'), first = open.find(s => s.id !== 'vision') ?? open[0]
  const next = first && nextStep(first.id as StepId, family, t)
  return (
    <div className="empty">
      <p className="private"><Icon name="lock" size={16} />{children}</p>
      {next && <Link className="btn sm" to={next.to}>{next.action}</Link>}
    </div>
  )
}
