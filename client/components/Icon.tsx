const ICONS = {
  route: <><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/></>,
  eye: <><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></>,
  flag: <><path d="M5 21V4M5 5h12l-2.5 4 2.5 4H5"/></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></>,
  sliders: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></>,
  target: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></>,
  heart: <><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/></>,
  sprout: <><path d="M12 21v-9M12 13c0-4-2.800-6-7-6 0 4 2.800 6 7 6zM12 11c0-3 2-5 6.500-5 0 3-2 5-6.500 5z"/></>,
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/></>,
  users: <><circle cx="9" cy="8.500" r="3"/><path d="M3 20c0-3.300 2.700-6 6-6s6 2.700 6 6"/><circle cx="17" cy="9.500" r="2.300"/><path d="M16.500 14.200c2.700.2 4.500 2.300 4.500 5"/></>,
  filter: <><path d="M4 5h16l-6 7.500V19l-4-2v-4.500z"/></>,
  check: <><path d="M5 12.500l4.500 4.500L19 7.500"/></>,
  down: <><path d="M6 9l6 6 6-6"/></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  bell: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2.500h-15z"/><path d="M10 21a2.200 2.200 0 0 0 4 0"/></>,
  link: <><path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1.200 1.200"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1.200-1.200"/></>,
  album: <><rect x="3.500" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="M4 17l5-4 3.500 2.500 3-2.500 4.500 4"/></>,
  home: <><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></>,
  board: <><rect x="4" y="4" width="4.500" height="16" rx="1"/><rect x="10" y="4" width="4.500" height="11" rx="1"/><rect x="16" y="4" width="4.500" height="7" rx="1"/></>,
  compare: <><path d="M12 4v16M9 8H4M9 12H6M9 16H3M15 8h5M15 12h3M15 16h6"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/></>,
  moon: <><path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/></>,
  screen: <><rect x="3.500" y="5" width="17" height="11" rx="1.500"/><path d="M9 20h6M12 16v4"/></>,
  side: <><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M9.500 5v14"/></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  out: <><path d="M14 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8M11 12h9M17 9l3 3-3 3"/></>,
  ask: <><circle cx="12" cy="12" r="8.5"/><path d="M9.500 9.700a2.600 2.600 0 1 1 3.700 2.400c-.8.4-1.200.9-1.200 1.800M12 16.800v.1"/></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></>,
}
export type IconName = keyof typeof ICONS

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}
