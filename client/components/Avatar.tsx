import type { Role } from '../../shared/types.ts'

/** Faceless characters: a woman for the wife, a man for the husband. */
const BUST = {
  wife: <>
    <path className="a-hair" d="M17 31c0-11 6.500-18 15-18s15 7 15 18v15c0 3-2 5-5 5H22c-3 0-5-2-5-5z"/>
    <path className="a-cloth" d="M9 66c0-11 9.500-17 23-17s23 6 23 17z"/>
    <rect className="a-skin" x="27.500" y="39" width="9" height="13" rx="4"/>
    <ellipse className="a-skin" cx="32" cy="30" rx="9.500" ry="11"/>
    <path className="a-hair" d="M21.500 30c-1-9 3.500-15 10.500-15s11.500 6 10.500 15c-2.500-5-6-8-10.500-8.500C27.500 22 24 25 21.500 30z"/>
  </>,
  husband: <>
    <path className="a-cloth" d="M7 66c0-11 10.500-16.500 25-16.500S57 55 57 66z"/>
    <path className="a-shirt" d="M26 50l6 7 6-7-6-2z"/>
    <rect className="a-skin" x="27" y="39" width="10" height="13" rx="4"/>
    <ellipse className="a-skin" cx="32" cy="30" rx="10" ry="11.500"/>
    <path className="a-hair" d="M21.300 29c-1.300-9 3.200-15.500 10.700-15.500S44 20 42.700 29c-.9-3.200-2.400-5.200-4.700-6.200-3.800 1.400-8.200 1.400-12 0-2.300 1-3.800 3-4.700 6.200z"/>
  </>,
}

export function Avatar({ role, size = 'sm', label, pending }: { role: Role; size?: 'sm' | 'md' | 'lg' | 'xl'; label: string; pending?: boolean }) {
  return (
    <svg className={`av av-${role} ${size === 'sm' ? '' : size} ${pending ? 'pending' : ''}`} viewBox="0 0 64 64" role="img" aria-label={label}>
      <rect className="a-bg" width="64" height="64" />
      {BUST[role]}
    </svg>
  )
}
