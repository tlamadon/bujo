import type { CSSProperties } from 'react'

const paths = {
  journal: <><path d="M6 3h13v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" /><path d="M7 3v18M11 8h4M11 12h4" /></>,
  flow: <><path d="M4 6h10M4 12h15M4 18h10M15 15l4 3-4 3" /></>,
  habit: <><path d="M12 21V10M12 15C4 15 3 10 3 6c6 0 9 3 9 9ZM12 11c0-6 3-8 9-8 0 5-3 8-9 8Z" /></>,
  collection: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  check: <path d="m5 12 4 4L19 6" />,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  right: <path d="m9 5 7 7-7 7" />,
  left: <path d="m15 5-7 7 7 7" />,
  down: <path d="m5 9 7 7 7-7" />,
  carry: <><path d="M8 5H4v4M4 5l6 6a5 5 0 0 0 7 0l3-3" /><path d="M15 8h5v5" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
  pen: <><path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14l-1 7Z" /><path d="M13 21h8" /></>,
  book: <><path d="M12 5C8 2 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-6-2-10 1ZM12 5v16" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1" /></>,
  tag: <><path d="M3 3h8l10 10-8 8L3 11V3Z" /><circle cx="7.5" cy="7.5" r="1" /></>,
  note: <path d="M6 8h12M6 12h12M6 16h7" />,
  repeat: <path d="M17 2.5 21 6.5 17 10.5M3 11.5v-2a3 3 0 0 1 3-3h15M7 21.5 3 17.5 7 13.5M21 12.5v2a3 3 0 0 1-3 3H3" />,
  // The three scales of the journal: a page, a week's columns, a month's calendar.
  day: <><rect x="5" y="3.5" width="14" height="17" rx="2.4" /><path d="M9 9.5h6M9 14h3.5" /></>,
  week: <><rect x="3.5" y="5" width="17" height="14" rx="2.4" /><path d="M9.2 5v14M14.8 5v14" /></>,
  month: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.4" /><path d="M3.5 10.2h17M8.4 3v3.6M15.6 3v3.6" /></>,
} as const

export type IconName = keyof typeof paths

export default function Icon({ name, size = 22, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>{paths[name]}</svg>
}
