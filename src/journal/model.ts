import {
  UNSCHEDULED, addDays, carryForwardDate, dateKind, isClosed, isoWeekKey,
  monthKey, parseTags, weekStart, type BujoEntry, type BujoStatus,
} from '@bujo/core'

export type EntryKind = 'task' | 'event' | 'note'

export interface EntryDraft {
  body: string
  kind: EntryKind
  date: string
  time: string
  priority: boolean
}

export function entryKind(entry: BujoEntry): EntryKind {
  const status = isClosed(entry) ? entry.prevStatus ?? 'task' : entry.status
  return status === 'event' || status === 'note' ? status : 'task'
}

/** Editing the words of a closed entry must not silently reopen it. */
export function editedStatus(entry: BujoEntry | undefined, kind: EntryKind): BujoStatus {
  return entry && entryKind(entry) === kind ? entry.status : kind
}

/** Keep every existing collection and accept new ones without a fixed palette of names. */
export function bodyWithCollections(body: string, collections: string): string {
  const existing = new Set(parseTags(body))
  const names = collections.split(/[\s,]+/).filter(Boolean).map(name => `#${name.replace(/^#+/, '')}`)
  const extra = parseTags(names.join(' ')).filter(name => !existing.has(name))
  return [body.trim(), ...extra.map(name => `#${name}`)].filter(Boolean).join(' ')
}

export function periodStart(date: string): string {
  const kind = dateKind(date)
  return kind === 'week' ? weekStart(date) : kind === 'month' ? `${date}-01` : date
}

/** Relative sections include all future dates, including tasks assigned to whole periods. */
export function upcomingGroups(entries: BujoEntry[], today: string): { date: string; entries: BujoEntry[] }[] {
  const grouped = new Map<string, BujoEntry[]>([[today, []]])
  for (const entry of entries) {
    if (entry.date === UNSCHEDULED || carryForwardDate(entry.date, today) !== null) continue
    const items = grouped.get(entry.date) ?? []
    items.push(entry)
    grouped.set(entry.date, items)
  }
  return [...grouped].sort(([a], [b]) => {
    if (a === today) return -1
    if (b === today) return 1
    return periodStart(a).localeCompare(periodStart(b)) || a.localeCompare(b)
  }).map(([date, items]) => ({ date, entries: items }))
}

export function quickDates(today: string): { label: string; date: string }[] {
  return [
    { label: 'Today', date: today },
    { label: 'Tomorrow', date: addDays(today, 1) },
    { label: 'This week', date: isoWeekKey(today) },
    { label: 'This month', date: monthKey(today) },
    { label: 'Someday', date: UNSCHEDULED },
  ]
}
