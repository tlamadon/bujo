/**
 * The flow: what goes where on the page that runs from today on.
 *
 * Today is Thursday 24 December 2026, in week 52 (Mon 21 – Sun 27). The week
 * after starts on Monday 28 December and runs into January.
 */

import { describe, expect, it } from 'vitest'
import { UNSCHEDULED, type BujoEntry, type BujoStatus } from '@bujo/core'
import { buildFlow, monthEntries, tally, weekEntries } from '../src/flow'

const TODAY = '2026-12-24'

let n = 0
function entry(date: string, body: string, status: BujoStatus = 'task', more: Partial<BujoEntry> = {}): BujoEntry {
  n += 1
  return { _id: `entry:${date}:${n}`, type: 'entry', date, status, body, createdAt: n, ...more }
}

const bodies = (entries: BujoEntry[]) => entries.map((e) => e.body)

describe('this week', () => {
  it('has the days after today, each with what is on it, and what is for the week', () => {
    const flow = buildFlow(
      [
        entry('2026-12-22', 'behind'),
        entry(TODAY, 'today'),
        entry('2026-12-25', 'lunch', 'event'),
        entry('2026-12-27', 'call'),
        entry('2026-W52', 'for the week'),
      ],
      TODAY,
    )
    expect(flow.week.week).toBe('2026-W52')
    expect(flow.week.days.map((d) => d.date)).toEqual(['2026-12-25', '2026-12-26', '2026-12-27'])
    expect(flow.week.days.map((d) => bodies(d.entries))).toEqual([['lunch'], [], ['call']])
    expect(bodies(flow.week.own)).toEqual(['for the week'])
  })

  it('has no days left on a Sunday', () => {
    expect(buildFlow([], '2026-12-27').week.days).toEqual([])
  })

  it('shows what matters first on a day: flagged, timed, open, then the rest', () => {
    const flow = buildFlow(
      [
        entry('2026-12-25', 'done', 'completed'),
        entry('2026-12-25', 'note', 'note'),
        entry('2026-12-25', 'task'),
        entry('2026-12-25', 'late', 'event', { time: '18:00' }),
        entry('2026-12-25', 'early', 'event', { time: '09:00' }),
        entry('2026-12-25', 'flagged', 'task', { priority: true }),
      ],
      TODAY,
    )
    expect(bodies(flow.week.days[0].entries)).toEqual(['flagged', 'early', 'late', 'task', 'note', 'done'])
  })
})

describe('the rest of this month', () => {
  it('is the weeks starting in it after this one, whole even when they run into the next month', () => {
    const flow = buildFlow(
      [entry('2026-12', 'for the month'), entry('2026-12-30', 'in december'), entry('2027-01-02', 'in january')],
      TODAY,
    )
    expect(flow.month.month).toBe('2026-12')
    expect(bodies(flow.month.own)).toEqual(['for the month'])
    expect(flow.month.weeks.map((w) => w.week)).toEqual(['2026-W53'])
    expect(flow.month.weeks[0].days).toHaveLength(7)
    expect(bodies(weekEntries(flow.month.weeks[0]))).toEqual(['in december', 'in january'])
  })

  it('is every later week of the month, early in it', () => {
    // Tuesday 1 December: its week started on Monday 30 November
    const flow = buildFlow([], '2026-12-01')
    expect(flow.week.week).toBe('2026-W49')
    expect(flow.month.weeks.map((w) => w.week)).toEqual(['2026-W50', '2026-W51', '2026-W52', '2026-W53'])
  })
})

describe('the months after', () => {
  it('are the next three, whatever is in them, each with the weeks that start in it', () => {
    const flow = buildFlow([], TODAY)
    expect(flow.later.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03'])
    // January's first days are in the week listed under December
    expect(flow.later[0].weeks.map((w) => w.week)).toEqual(['2027-W01', '2027-W02', '2027-W03', '2027-W04'])
    expect(flow.later[0].weeks[0].days[0].date).toBe('2027-01-04')
  })

  it('include a later month only when it has something', () => {
    const flow = buildFlow(
      [entry('2027-07-14', 'a day'), entry('2027-W40', 'a week'), entry('2027-11', 'a month')],
      TODAY,
    )
    expect(flow.later.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03', '2027-07', '2027-10', '2027-11'])
    expect(bodies(monthEntries(flow.later[3]))).toEqual(['a day'])
    // Week 40 starts on Monday 4 October
    expect(bodies(monthEntries(flow.later[4]))).toEqual(['a week'])
    expect(bodies(monthEntries(flow.later[5]))).toEqual(['a month'])
  })

  it('leave out what is behind, and what has no date', () => {
    const flow = buildFlow(
      [entry('2026-11', 'last month'), entry('2026-W50', 'an earlier week'), entry(UNSCHEDULED, 'someday')],
      TODAY,
    )
    expect(flow.later.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03'])
    expect(flow.later.flatMap(monthEntries)).toEqual([])
  })
})

describe('everything is somewhere once', () => {
  it('puts each day from tomorrow on under one week, and each week under one month', () => {
    const dated = Array.from({ length: 120 }, (_, i) => {
      const day = new Date(Date.UTC(2026, 11, 25 + i)).toISOString().slice(0, 10)
      return entry(day, day)
    })
    const flow = buildFlow(dated, TODAY, 4)
    const seen = [
      ...weekEntries(flow.week),
      ...monthEntries(flow.month),
      ...flow.later.flatMap(monthEntries),
    ].map((e) => e.body)
    expect(seen).toEqual(dated.map((e) => e.body))
  })
})

describe('someday', () => {
  it('counts the open tasks with no date', () => {
    const flow = buildFlow(
      [entry(UNSCHEDULED, 'a'), entry(UNSCHEDULED, 'b'), entry(UNSCHEDULED, 'done', 'completed')],
      TODAY,
    )
    expect(flow.someday).toBe(2)
  })
})

describe('a tally', () => {
  it('counts what is open, the events, and everything', () => {
    expect(tally([entry(TODAY, 'a'), entry(TODAY, 'b', 'event'), entry(TODAY, 'c', 'completed')])).toEqual({
      open: 1,
      events: 1,
      total: 3,
    })
  })
})
