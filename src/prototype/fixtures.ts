export type EntryKind = 'task' | 'event' | 'note'

export interface Entry {
  id: string
  text: string
  kind: EntryKind
  date: string
  tag?: string
  time?: string
  done?: boolean
  priority?: boolean
}

// A fixed sample day keeps the prototype useful whenever it is opened.
export const TODAY = '2026-12-24'

export const sampleEntries: Entry[] = [
  { id: 'presents', text: 'Wrap the presents', kind: 'task', date: TODAY, tag: 'home', priority: true },
  { id: 'report', text: 'Finish the referee report', kind: 'task', date: TODAY, tag: 'work' },
  { id: 'champagne', text: 'Buy champagne', kind: 'task', date: TODAY, tag: 'personal' },
  { id: 'shops', text: 'Shops close at 17:00. Leave a little time for the walk home.', kind: 'note', date: TODAY },
  { id: 'dinner', text: 'Dinner at Claire’s', kind: 'event', date: TODAY, time: '19:30', tag: 'personal' },
  { id: 'cake', text: 'Pick up the cake', kind: 'task', date: TODAY, tag: 'home', done: true },
  { id: 'tidy', text: 'Tidy the living room', kind: 'task', date: TODAY, tag: 'home', done: true },
  { id: 'photos', text: 'Print a few photos for Mum', kind: 'task', date: '2026-12-23', tag: 'personal' },
  { id: 'inbox', text: 'Clear the last few emails', kind: 'task', date: '2026-12-22', tag: 'work' },
  { id: 'book', text: 'Return the library books', kind: 'task', date: '2026-12-21', tag: 'personal' },
  { id: 'walk', text: 'A long walk, nowhere in particular', kind: 'event', date: '2026-12-25', time: '10:00', tag: 'personal' },
  { id: 'lunch', text: 'Christmas lunch with the family', kind: 'event', date: '2026-12-25', time: '13:00', tag: 'home' },
  { id: 'read', text: 'Start the book on the nightstand', kind: 'task', date: '2026-12-26', tag: 'personal' },
  { id: 'reflect', text: 'Make a little space to reflect on the year', kind: 'task', date: '2026-12-27', tag: 'personal' },
  { id: 'review', text: 'Write a year-end reflection', kind: 'task', date: '2026-12-31', tag: 'personal' },
  { id: 'outline', text: 'Outline the next research project', kind: 'task', date: '2027-01-04', tag: 'work' },
  { id: 'garden', text: 'Plan a small balcony garden', kind: 'note', date: 'someday', tag: 'home' },
  { id: 'trip', text: 'A weekend by the sea', kind: 'task', date: 'someday', tag: 'personal' },
]

export const sampleHabits = [
  { id: 'reading', name: 'Read a few pages', icon: 'book' as const, days: [true, true, true, true, false, false, false] },
  { id: 'outside', name: 'Get outside', icon: 'sun' as const, days: [true, true, true, false, false, false, false] },
  { id: 'journal', name: 'A moment to journal', icon: 'pen' as const, days: [true, false, true, false, false, false, false] },
]

export function dateValue(date: string) {
  return new Date(`${date}T12:00:00`)
}

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function shiftDate(date: string, offset: number) {
  const next = dateValue(date)
  next.setDate(next.getDate() + offset)
  return dateKey(next)
}

export function weekDates(date: string) {
  const day = dateValue(date).getDay()
  const monday = shiftDate(date, -((day + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => shiftDate(monday, i))
}

export function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return dateValue(date).toLocaleDateString('en-US', options)
}
