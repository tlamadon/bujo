/**
 * Month, week and day as three zooms of one thing.
 *
 * Today is Thursday 24 December 2026, in week 52 (Mon 21 – Sun 27).
 */

import { describe, expect, it } from 'vitest'
import { cursorFor, motionBetween, zoomRoute } from '../src/zoom'
import type { Route } from '../src/router'

const TODAY = '2026-12-24'

const month = (m: string | null): Route => ({ view: 'monthly', month: m })
const week = (w: string | null): Route => ({ view: 'weekly', week: w })
const day = (d: string | null): Route => ({ view: 'daily', date: d })

describe('the cursor', () => {
  it('is the day on screen', () => {
    expect(cursorFor(day('2026-11-03'), '2026-12-01', TODAY)).toBe('2026-11-03')
    expect(cursorFor(day(null), '2026-12-01', TODAY)).toBe(TODAY)
  })

  it('stays where it was while the week or month on screen has it', () => {
    expect(cursorFor(week('2026-W52'), '2026-12-27', TODAY)).toBe('2026-12-27')
    expect(cursorFor(month('2026-12'), '2026-12-03', TODAY)).toBe('2026-12-03')
  })

  it('is today in this week and this month, coming from elsewhere', () => {
    expect(cursorFor(week(null), '2026-11-03', TODAY)).toBe(TODAY)
    expect(cursorFor(month(null), '2026-11-03', TODAY)).toBe(TODAY)
    expect(cursorFor(week(null), null, TODAY)).toBe(TODAY)
  })

  it('keeps its day of the week in another week', () => {
    // From Sunday 27 December to the week after
    expect(cursorFor(week('2026-W53'), '2026-12-27', TODAY)).toBe('2027-01-03')
  })

  it('keeps its day of the month in another month, as far as that month goes', () => {
    expect(cursorFor(month('2027-01'), '2026-12-14', TODAY)).toBe('2027-01-14')
    expect(cursorFor(month('2027-02'), '2027-01-31', TODAY)).toBe('2027-02-28')
  })

  it('is left alone by the views with no date', () => {
    expect(cursorFor({ view: 'future' }, '2026-11-03', TODAY)).toBe('2026-11-03')
  })
})

describe('zooming in', () => {
  it('goes from a month to the week of the cursor', () => {
    expect(zoomRoute(month('2026-12'), 1, '2026-12-08', TODAY)).toEqual(week('2026-W50'))
  })

  it('goes from a week to the day of the cursor', () => {
    expect(zoomRoute(week('2026-W50'), 1, '2026-12-08', TODAY)).toEqual(day('2026-12-08'))
  })

  it('goes to this week and to today from where they are, as the routes that follow the clock', () => {
    expect(zoomRoute(month(null), 1, null, TODAY)).toEqual(week(null))
    expect(zoomRoute(week(null), 1, null, TODAY)).toEqual(day(null))
  })

  it('stops at the day', () => {
    expect(zoomRoute(day(null), 1, null, TODAY)).toBeNull()
  })
})

describe('zooming out', () => {
  it('goes from a day to its week, and from a week to the month of the cursor', () => {
    expect(zoomRoute(day('2026-12-08'), -1, null, TODAY)).toEqual(week('2026-W50'))
    expect(zoomRoute(week('2026-W50'), -1, '2026-12-08', TODAY)).toEqual(month(null))
  })

  it('takes a week across two months to the one the cursor is in', () => {
    // Week 53: Mon 28 December – Sun 3 January
    expect(zoomRoute(week('2026-W53'), -1, '2026-12-30', TODAY)).toEqual(month(null))
    expect(zoomRoute(week('2026-W53'), -1, '2027-01-02', TODAY)).toEqual(month('2027-01'))
  })

  it('stops at the month', () => {
    expect(zoomRoute(month(null), -1, null, TODAY)).toBeNull()
  })

  it('comes back to where it left: out and in again is the same day', () => {
    const start = day('2026-12-08')
    const cursor = cursorFor(start, null, TODAY)
    const up = zoomRoute(start, -1, cursor, TODAY) as Route
    const top = zoomRoute(up, -1, cursorFor(up, cursor, TODAY), TODAY) as Route
    const down = zoomRoute(top, 1, cursorFor(top, cursor, TODAY), TODAY) as Route
    expect(zoomRoute(down, 1, cursorFor(down, cursor, TODAY), TODAY)).toEqual(start)
  })
})

describe('the views with no date', () => {
  it('have no zoom', () => {
    expect(zoomRoute({ view: 'future' }, 1, null, TODAY)).toBeNull()
    expect(zoomRoute({ view: 'tags', tag: null }, -1, null, TODAY)).toBeNull()
  })
})

describe('how a change of route moves', () => {
  it('in and out between zooms', () => {
    expect(motionBetween(month(null), week(null), TODAY)).toBe('in')
    expect(motionBetween(week(null), day(null), TODAY)).toBe('in')
    expect(motionBetween(day(null), week(null), TODAY)).toBe('out')
    expect(motionBetween(day(null), month(null), TODAY)).toBe('out')
  })

  it('on and back in time at the same zoom', () => {
    expect(motionBetween(day(null), day('2026-12-25'), TODAY)).toBe('next')
    expect(motionBetween(day('2026-12-25'), day(null), TODAY)).toBe('prev')
    expect(motionBetween(week(null), week('2026-W53'), TODAY)).toBe('next')
    expect(motionBetween(week('2027-W01'), week('2026-W53'), TODAY)).toBe('prev')
    expect(motionBetween(month('2027-01'), month(null), TODAY)).toBe('prev')
  })

  it('not at all for the same place, or to and from the other views', () => {
    expect(motionBetween(day(null), day(TODAY), TODAY)).toBeNull()
    expect(motionBetween(day(null), { view: 'future' }, TODAY)).toBeNull()
    expect(motionBetween({ view: 'tags', tag: null }, week(null), TODAY)).toBeNull()
  })
})
