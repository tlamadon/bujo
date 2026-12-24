// The month, the week and the day are one thing at three zooms. Side to side
// goes between them: in from the month to a week to a day, and back out.
// Up and down goes through time at the zoom one is at.
//
// Zooming in needs to know where: which week of the month, which day of the
// week. That is the cursor, the day last looked at or picked. It follows what
// is on screen, so zooming out and in again comes back to the same place.

import { isoWeekKey, monthDays, monthKey, weekDays, weekdayOf } from '@bujo/core'
import { dayRoute, monthRoute, weekRoute, type Route } from './router'

const LEVELS: Partial<Record<Route['view'], number>> = { monthly: 0, weekly: 1, daily: 2 }

/** The day in focus for a route, given the one that was (`null`: none yet, so today). */
export function cursorFor(route: Route, cursor: string | null, today: string): string {
  const was = cursor ?? today
  switch (route.view) {
    case 'daily':
      return route.date ?? today
    case 'weekly': {
      const days = weekDays(route.week ?? isoWeekKey(today))
      if (days.includes(was)) return was
      // Another week: today if it is this one, or the same day of the week
      return days.includes(today) ? today : days[weekdayOf(was) - 1]
    }
    case 'monthly': {
      const month = route.month ?? monthKey(today)
      if (monthKey(was) === month) return was
      if (monthKey(today) === month) return today
      // Another month: the same day of the month, as far as it has one
      const days = monthDays(month)
      return days[Math.min(Number(was.slice(8)), days.length) - 1]
    }
    default:
      return was
  }
}

/** One step in (+1) or out (-1) from a route; null where there is none to take. */
export function zoomRoute(route: Route, dir: 1 | -1, cursor: string | null, today: string): Route | null {
  const at = cursorFor(route, cursor, today)
  switch (route.view) {
    case 'monthly':
      return dir > 0 ? weekRoute(isoWeekKey(at), today) : null
    case 'weekly':
      return dir > 0 ? dayRoute(at, today) : monthRoute(monthKey(at), today)
    case 'daily':
      return dir > 0 ? null : weekRoute(isoWeekKey(at), today)
    default:
      return null
  }
}

/** How going from one route to another moves: in or out of a zoom, or on or back in time. */
export type Motion = 'in' | 'out' | 'next' | 'prev'

function when(route: Route, today: string): string | null {
  switch (route.view) {
    case 'daily':
      return route.date ?? today
    case 'weekly':
      return route.week ?? isoWeekKey(today)
    case 'monthly':
      return route.month ?? monthKey(today)
    default:
      return null
  }
}

export function motionBetween(from: Route, to: Route, today: string): Motion | null {
  const a = LEVELS[from.view]
  const b = LEVELS[to.view]
  if (a === undefined || b === undefined) return null
  if (a !== b) return b > a ? 'in' : 'out'
  const before = when(from, today)
  const after = when(to, today)
  if (before === null || after === null || before === after) return null
  return after > before ? 'next' : 'prev'
}

const FROM: Record<Motion, string> = {
  in: 'translateX(2rem) scale(0.97)',
  out: 'translateX(-2rem) scale(1.03)',
  next: 'translateY(2rem)',
  prev: 'translateY(-2rem)',
}

/** Show the page arriving from where the move came from: the side for a zoom, above or below for time. */
export function playMotion(page: HTMLElement | null, motion: Motion): void {
  if (!page || typeof page.animate !== 'function') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  page.animate(
    [
      { opacity: 0, transform: FROM[motion] },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 200, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
  )
}
