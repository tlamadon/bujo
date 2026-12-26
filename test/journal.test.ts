import { describe, expect, it } from 'vitest'
import { EVERY_DAY, UNSCHEDULED, habitStreak, type BujoEntry, type HabitDoc } from '@bujo/core'
import { bodyWithCollections, editedStatus, entryKind, flowSections, repeatDays, upcomingGroups } from '../src/journal/model'
import { parseRoute, routeForDate, routeHash } from '../src/router'

const makeEntry = (date: string, fields: Partial<BujoEntry> = {}): BujoEntry => ({
  _id: `${date}:1:sample`, type: 'entry', date, status: 'task', body: 'Something to do', createdAt: 1, ...fields,
})

describe('live journal entry editing', () => {
  it('keeps multiple collections, accepts new names, and deduplicates inline tags', () => {
    expect(bodyWithCollections('Read the paper #research', '#research #Work, household new-project'))
      .toBe('Read the paper #research #work #household #new-project')
  })

  it('allows removing every collection without rewriting the entry text', () => {
    expect(bodyWithCollections('Meet at 17:30', '')).toBe('Meet at 17:30')
  })

  it.each(['completed', 'dropped'] as const)('keeps an edited %s event closed and retains its original kind', status => {
    const entry = makeEntry('2026-12-24', { status, prevStatus: 'event', time: '19:30' })
    expect(entryKind(entry)).toBe('event')
    expect(editedStatus(entry, 'event')).toBe(status)
    expect(editedStatus(entry, 'task')).toBe('task')
  })

  it('keeps completed notes separate from completed tasks', () => {
    expect(entryKind(makeEntry('2026-12-24', { status: 'completed', prevStatus: 'note' }))).toBe('note')
    expect(entryKind(makeEntry('2026-12-24', { status: 'completed' }))).toBe('task')
  })
})

describe('live journal flow', () => {
  it('includes whole periods and distant future entries, while keeping overdue and someday separate', () => {
    const dates = ['2026-12-23', '2026-W51', '2026-11', '2026-12-24', '2026-W52', '2026-12', '2027-06', '2028-W01', '2029-01-02', UNSCHEDULED]
    const groups = upcomingGroups(dates.map(date => makeEntry(date)), '2026-12-24')
    expect(groups[0].date).toBe('2026-12-24')
    expect(groups.map(group => group.date).sort()).toEqual(['2026-12-24', '2026-W52', '2026-12', '2027-06', '2028-W01', '2029-01-02'].sort())
    expect(groups.flatMap(group => group.entries)).toHaveLength(6)
  })

  it('preserves both open and closed entries, and does not duplicate multi-tag entries', () => {
    const entries = [makeEntry('2026-12-25', { tags: ['work', 'home'] }), makeEntry('2026-12-25', { _id: 'completed', status: 'completed' })]
    const group = upcomingGroups(entries, '2026-12-24').find(group => group.date === '2026-12-25')!
    expect(group.entries).toEqual(entries)
  })
})

describe('journal links', () => {
  it('round trips the habits view and keeps old daily and collection links working', () => {
    for (const hash of ['#/habits', '#/daily/2026-12-24', '#/tags/research', '#/weekly/2026-W53', '#/monthly/2027-01', '#/future', '#/catchup']) {
      expect(routeHash(parseRoute(hash))).toBe(hash)
    }
  })

  it('opens a moved weekly entry in its actual week', () => {
    expect(routeForDate('2026-W53', '2026-12-24')).toEqual({ view: 'weekly', week: '2026-W53' })
    expect(routeForDate('2026-W52', '2026-12-24')).toEqual({ view: 'weekly', week: null })
    expect(routeForDate(UNSCHEDULED, '2026-12-24')).toEqual({ view: 'future' })
  })
})

describe('recurring tasks', () => {
  const habit = (days: number[], start = '2026-11-01'): HabitDoc => ({
    _id: 'habit:1:sample', type: 'habit', body: 'Read', days, start, createdAt: 1,
  })
  const streak = (h: HabitDoc, done: string[], asOf: string, since = '2026-01-01') =>
    habitStreak(h, day => done.includes(day), asOf, since)

  it('counts the days in a row up to and including the day itself', () => {
    // 2026-12-26 is a Saturday
    const done = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']
    expect(streak(habit(EVERY_DAY), done, '2026-12-26')).toBe(4)
  })

  it('does not hold a day still open against the run', () => {
    const done = ['2026-12-23', '2026-12-24', '2026-12-25']
    expect(streak(habit(EVERY_DAY), done, '2026-12-26')).toBe(3)
  })

  it('ends the run at a day that was missed', () => {
    const done = ['2026-12-20', '2026-12-21', '2026-12-23', '2026-12-24', '2026-12-25']
    expect(streak(habit(EVERY_DAY), done, '2026-12-26')).toBe(3)
    expect(streak(habit(EVERY_DAY), ['2026-12-20'], '2026-12-26')).toBe(0)
  })

  it('passes over the days the task is not for', () => {
    // Mondays and Thursdays: Dec 14, 17, 21, 24
    const done = ['2026-12-14', '2026-12-17', '2026-12-21', '2026-12-24']
    expect(streak(habit([1, 4]), done, '2026-12-26')).toBe(4)
    expect(streak(habit([1, 4]), ['2026-12-14', '2026-12-17', '2026-12-24'], '2026-12-26')).toBe(1)
  })

  it('looks no further back than its first day, or than it is told to', () => {
    const done = ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']
    expect(streak(habit(EVERY_DAY, '2026-12-24'), done, '2026-12-26')).toBe(3)
    expect(streak(habit(EVERY_DAY), done, '2026-12-26', '2026-12-25')).toBe(2)
  })

  it('turns a repeat choice into weekdays, from the day the task starts', () => {
    expect(repeatDays('none', '2026-12-26')).toBeUndefined()
    expect(repeatDays('daily', '2026-12-26')).toEqual(EVERY_DAY)
    expect(repeatDays('weekdays', '2026-12-26')).toEqual([1, 2, 3, 4, 5])
    expect(repeatDays('weekends', '2026-12-26')).toEqual([6, 7])
    expect(repeatDays('weekly', '2026-12-26')).toEqual([6])
  })
})

describe('flow', () => {
  // Saturday 2026-12-26, in week 2026-W52 (Dec 21 – 27)
  const TODAY = '2026-12-26'
  const sections = (dates: string[]) =>
    flowSections(dates.map((date, i) => makeEntry(date, { _id: `${date}:${i}:x` })), TODAY)
      .map(section => [section.id, section.groups.map(group => group.date)])

  it('goes from near to far: today, this week, this month, later', () => {
    expect(sections(['2027-01-05', '2026-12', '2026-12-29', '2026-W52', TODAY, '2026-12-27', '2027-01'])).toEqual([
      ['today', [TODAY]],
      ['week', ['2026-W52', '2026-12-27']],
      ['month', ['2026-12', '2026-12-29']],
      ['later', ['2027-01', '2027-01-05']],
    ])
  })

  it('always has today, this week and this month, and "later" only with something in it', () => {
    expect(sections([])).toEqual([['today', [TODAY]], ['week', []], ['month', []]])
  })

  it('puts a later week of this month under the month, its own tasks before its days', () => {
    expect(sections(['2026-12-28', '2026-W53', '2026-12-30'])[2]).toEqual(['month', ['2026-W53', '2026-12-28', '2026-12-30']])
  })

  it('keeps the days of this week that fall in next month under this week', () => {
    // Wednesday 2026-12-30 is in week 2026-W53, which runs into January
    const out = flowSections([makeEntry('2027-01-02', { _id: 'a' }), makeEntry('2027-01-04', { _id: 'b' })], '2026-12-30')
    expect(out.map(section => [section.id, section.groups.map(group => group.date)])).toEqual([
      ['today', ['2026-12-30']],
      ['week', ['2027-01-02']],
      ['month', []],
      ['later', ['2027-01-04']],
    ])
  })

  it('leaves out what is behind and what has no date', () => {
    expect(sections(['2026-12-24', '2026-W51', '2026-11', UNSCHEDULED])).toEqual([['today', [TODAY]], ['week', []], ['month', []]])
  })
})
