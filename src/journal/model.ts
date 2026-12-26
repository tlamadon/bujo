import {
  UNSCHEDULED, addDays, carryForwardDate, dateKind, isClosed, isoWeekKey,
  monthKey, parseTags, weekdayOf, weekStart, type BujoEntry, type BujoStatus,
} from '@bujo/core'

export type EntryKind = 'task' | 'event' | 'note'

export interface EntryDraft {
  body: string
  kind: EntryKind
  date: string
  time: string
  priority: boolean
  /** The ISO weekdays a new task repeats on (1 = Monday), when it is to be done again and again */
  repeat?: number[]
}

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekends' | 'weekly'

/** The weekdays a repeat choice stands for, for a task starting on `day`. Undefined: it does not repeat. */
export function repeatDays(repeat: Repeat, day: string): number[] | undefined {
  switch (repeat) {
    case 'none':
      return undefined
    case 'daily':
      return [1, 2, 3, 4, 5, 6, 7]
    case 'weekdays':
      return [1, 2, 3, 4, 5]
    case 'weekends':
      return [6, 7]
    case 'weekly':
      return [weekdayOf(day)]
  }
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
    // Starting the same day, the wider one first: a week's own tasks come before its Monday's
    return periodStart(a).localeCompare(periodStart(b)) || a.length - b.length || a.localeCompare(b)
  }).map(([date, items]) => ({ date, entries: items }))
}

/** How far back a run of days is looked for: a run this long may be longer still */
const STREAK_DAYS = 365

/** The day a habit's run is counted back from, and the first day that is looked at */
export function streakSpan(date: string, today: string): [since: string, asOf: string] {
  const asOf = date < today ? date : today
  return [addDays(asOf, -STREAK_DAYS), asOf]
}

export type FlowSectionId = 'today' | 'week' | 'month' | 'later'

export interface FlowSection {
  id: FlowSectionId
  groups: { date: string; entries: BujoEntry[] }[]
}

/**
 * What is ahead, from near to far: today, the rest of this week, the rest of
 * this month, and whatever is later. Each section lists its dates in order,
 * the tasks of the week or month as a whole first. A day belongs to the
 * nearest section that holds it, so the days of this week that fall in next
 * month are still "this week". Today, this week and this month are always
 * there, even with nothing in them; "later" only when it has something.
 */
export function flowSections(entries: BujoEntry[], today: string): FlowSection[] {
  const week = isoWeekKey(today)
  const month = monthKey(today)
  const sectionOf = (date: string): FlowSectionId => {
    if (date === today) return 'today'
    const kind = dateKind(date)
    if (kind === 'month') return date === month ? 'month' : 'later'
    if ((kind === 'week' ? date : isoWeekKey(date)) === week) return 'week'
    return monthKey(periodStart(date)) === month ? 'month' : 'later'
  }
  const sections: Record<FlowSectionId, FlowSection> = {
    today: { id: 'today', groups: [] },
    week: { id: 'week', groups: [] },
    month: { id: 'month', groups: [] },
    later: { id: 'later', groups: [] },
  }
  for (const group of upcomingGroups(entries, today)) sections[sectionOf(group.date)].groups.push(group)
  return [sections.today, sections.week, sections.month, ...(sections.later.groups.length ? [sections.later] : [])]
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
