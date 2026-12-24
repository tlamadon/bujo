// The flow: one page from today on, with less and less detail the further
// away things are. Today in full; the rest of this week day by day; the rest
// of this month week by week; what comes after month by month.
//
// This file only says what goes where. Each day belongs to one week (its ISO
// week) and each week to one month — the one its Monday is in — so nothing is
// counted twice, and a week that runs over the end of a month stays whole.

import {
  UNSCHEDULED,
  addMonths,
  dateKind,
  isoWeekKey,
  monthDays,
  monthKey,
  weekDays,
  weekStart,
  weekdayOf,
  type BujoEntry,
} from '@bujo/core'

export interface FlowDay {
  date: string
  entries: BujoEntry[]
}

export interface FlowWeek {
  /** ISO week, YYYY-Www */
  week: string
  /** What is for the week as a whole, with no day yet */
  own: BujoEntry[]
  days: FlowDay[]
}

export interface FlowMonth {
  /** YYYY-MM */
  month: string
  /** What is for the month as a whole */
  own: BujoEntry[]
  /** The weeks starting in it that are still to come */
  weeks: FlowWeek[]
}

export interface Flow {
  /** This week: what is for the week, and the days left in it after today */
  week: FlowWeek
  /** This month: what is for the month, and the weeks left in it after this one */
  month: FlowMonth
  /** The months after: the next few whatever is in them, and any later one that has something */
  later: FlowMonth[]
  /** Open tasks on no date at all */
  someday: number
}

/** How much is in a day, a week or a month, for when that is all there is room to say */
export interface Tally {
  open: number
  events: number
  /** Everything, whatever its state */
  total: number
}

export function tally(entries: BujoEntry[]): Tally {
  return {
    open: entries.filter((e) => e.status === 'task').length,
    events: entries.filter((e) => e.status === 'event').length,
    total: entries.length,
  }
}

export function weekEntries(week: FlowWeek): BujoEntry[] {
  return [...week.own, ...week.days.flatMap((day) => day.entries)]
}

export function monthEntries(month: FlowMonth): BujoEntry[] {
  return [...month.own, ...month.weeks.flatMap(weekEntries)]
}

/** The month a week is listed under: the one its Monday is in */
function monthOfWeek(week: string): string {
  return monthKey(weekStart(week))
}

/**
 * What a glance at a day should show first: what is flagged, what has a
 * time, what is open — and what is over last.
 */
function rank(entry: BujoEntry): number {
  if (entry.status === 'task') return entry.priority ? 0 : 2
  if (entry.status === 'event') return 1
  if (entry.status === 'note') return 3
  return 4
}

function byGlance(a: BujoEntry, b: BujoEntry): number {
  return rank(a) - rank(b) || (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt - b.createdAt
}

/** How many months after this one are listed even when empty */
const MONTHS_AHEAD = 3

export function buildFlow(entries: BujoEntry[], today: string, monthsAhead: number = MONTHS_AHEAD): Flow {
  const byDate = new Map<string, BujoEntry[]>()
  for (const entry of entries) {
    const list = byDate.get(entry.date)
    if (list) list.push(entry)
    else byDate.set(entry.date, [entry])
  }
  for (const list of byDate.values()) list.sort(byGlance)
  const on = (date: string) => byDate.get(date) ?? []

  const thisWeek = isoWeekKey(today)
  const thisMonth = monthKey(today)

  const week = (key: string, from?: string): FlowWeek => ({
    week: key,
    own: on(key),
    days: weekDays(key)
      .filter((date) => from === undefined || date > from)
      .map((date) => ({ date, entries: on(date) })),
  })

  // The weeks starting in a month that come after this one
  const month = (key: string): FlowMonth => ({
    month: key,
    own: on(key),
    weeks: monthDays(key)
      .filter((date) => weekdayOf(date) === 1)
      .map(isoWeekKey)
      .filter((w) => w > thisWeek)
      .map((w) => week(w)),
  })

  // The next few months, and any later one that has something, however far
  const months = new Set<string>()
  for (let i = 1; i <= monthsAhead; i++) months.add(addMonths(thisMonth, i))
  for (const date of byDate.keys()) {
    const kind = dateKind(date)
    const under =
      kind === 'day' ? monthOfWeek(isoWeekKey(date)) : kind === 'week' ? monthOfWeek(date) : kind === 'month' ? date : null
    if (under !== null && under > thisMonth) months.add(under)
  }

  return {
    week: week(thisWeek, today),
    month: month(thisMonth),
    later: [...months].sort().map(month),
    someday: on(UNSCHEDULED).filter((e) => e.status === 'task').length,
  }
}
