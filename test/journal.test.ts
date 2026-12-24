import { describe, expect, it } from 'vitest'
import { UNSCHEDULED, type BujoEntry } from '@bujo/core'
import { bodyWithCollections, editedStatus, entryKind, upcomingGroups } from '../src/journal/model'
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
