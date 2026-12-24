// Where the app is, kept in the URL hash so a reload, a shared link and the
// back button all land in the right place:
//
//   #/flow               from today on, less detailed the further away
//   #/daily              today (follows the clock)
//   #/daily/2026-11-22   a given day
//   #/weekly/2026-W47    #/monthly/2026-11
//   #/future             #/tags            #/tags/work
//   #/catchup            open tasks left behind, to decide one by one
//
// A hash needs nothing from the server and survives the service worker's
// "every navigation is index.html" rule.

import { useMemo, useSyncExternalStore } from 'react'
import {
  addDays,
  addMonths,
  addWeeks,
  isDayDate,
  isMonthKey,
  isWeekKey,
  isoWeekKey,
  monthKey,
} from '@bujo/core'

/** The views in the navigation */
export type View = 'flow' | 'daily' | 'weekly' | 'monthly' | 'future' | 'tags' | 'habits'

export const VIEWS: View[] = ['flow', 'daily', 'weekly', 'monthly', 'future', 'tags']

/** A null date, week or month means "the current one". */
export type Route =
  | { view: 'flow' }
  | { view: 'daily'; date: string | null }
  | { view: 'weekly'; week: string | null }
  | { view: 'monthly'; month: string | null }
  | { view: 'future' }
  | { view: 'habits' }
  | { view: 'tags'; tag: string | null }
  /** Not in the navigation: reached from the count of tasks left behind */
  | { view: 'catchup' }

export function defaultRoute(view: View): Route {
  switch (view) {
    case 'daily':
      return { view, date: null }
    case 'weekly':
      return { view, week: null }
    case 'monthly':
      return { view, month: null }
    case 'flow':
    case 'future':
    case 'habits':
      return { view }
    case 'tags':
      return { view, tag: null }
  }
}

export function parseRoute(hash: string): Route {
  const [view, arg] = hash.replace(/^#\/?/, '').split('/')
  switch (view) {
    case 'weekly':
      return { view, week: arg && isWeekKey(arg) ? arg : null }
    case 'monthly':
      return { view, month: arg && isMonthKey(arg) ? arg : null }
    case 'flow':
    case 'future':
    case 'catchup':
    case 'habits':
      return { view }
    case 'tags': {
      let tag: string | null = null
      try {
        tag = arg ? decodeURIComponent(arg).toLowerCase() : null
      } catch {
        // A malformed escape: show the tag list.
      }
      return { view, tag }
    }
    default:
      return { view: 'daily', date: arg && isDayDate(arg) ? arg : null }
  }
}

export function routeHash(route: Route): string {
  switch (route.view) {
    case 'daily':
      return route.date ? `#/daily/${route.date}` : '#/daily'
    case 'weekly':
      return route.week ? `#/weekly/${route.week}` : '#/weekly'
    case 'monthly':
      return route.month ? `#/monthly/${route.month}` : '#/monthly'
    case 'flow':
      return '#/flow'
    case 'future':
      return '#/future'
    case 'catchup':
      return '#/catchup'
    case 'habits':
      return '#/habits'
    case 'tags':
      return route.tag ? `#/tags/${encodeURIComponent(route.tag)}` : '#/tags'
  }
}

/** Routes for a specific day, week or month; the current one is stored as null so it follows the clock. */
export function dayRoute(date: string, today: string): Route {
  return { view: 'daily', date: date === today ? null : date }
}

export function weekRoute(week: string, today: string): Route {
  return { view: 'weekly', week: week === isoWeekKey(today) ? null : week }
}

export function monthRoute(month: string, today: string): Route {
  return { view: 'monthly', month: month === monthKey(today) ? null : month }
}

/** Where an entry dated `date` lives: its day, its month, or the future log. */
export function routeForDate(date: string, today: string): Route {
  if (isDayDate(date)) return dayRoute(date, today)
  if (isMonthKey(date)) return monthRoute(date, today)
  if (isWeekKey(date)) return weekRoute(date, today)
  return { view: 'future' }
}

/** The previous (-1) or next (+1) day, week or month; null for views without one. */
export function shiftRoute(route: Route, dir: number, today: string): Route | null {
  switch (route.view) {
    case 'daily':
      return dayRoute(addDays(route.date ?? today, dir), today)
    case 'weekly':
      return weekRoute(addWeeks(route.week ?? isoWeekKey(today), dir), today)
    case 'monthly':
      return monthRoute(addMonths(route.month ?? monthKey(today), dir), today)
    default:
      return null
  }
}

const ROUTE_EVENT = 'bujo:route'

/**
 * Whether the app keeps no browser history at all.
 *
 * An app kept on the home screen of an iPhone or iPad has no Back button, but
 * the system still goes "back" on a swipe from the left edge of the screen —
 * the very gesture that marks an entry done here. A page cannot turn that
 * gesture off; it only has nothing to do when there is nothing to go back to.
 * So there, every navigation replaces the current history entry instead of
 * adding one. (`navigator.standalone` exists on iOS only, and is true only
 * in a home-screen app. Elsewhere Back keeps working as it does.)
 */
export const KEEPS_NO_HISTORY =
  typeof navigator !== 'undefined' && (navigator as { standalone?: boolean }).standalone === true

/**
 * Go to a route. A plain navigation adds a history entry (so Back returns);
 * `replace` swaps the current one — used for stepping day by day, which would
 * otherwise bury the previous view under dozens of entries.
 */
export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  const hash = routeHash(route)
  if (hash === window.location.hash) return
  if (options.replace || KEEPS_NO_HISTORY) window.history.replaceState(null, '', hash)
  else window.history.pushState(null, '', hash)
  window.dispatchEvent(new Event(ROUTE_EVENT))
}

// A plain link to another view (`<a href="#/tags/work">`) adds a history
// entry by itself. Where none is kept, such a click is taken over.
if (KEEPS_NO_HISTORY) {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0) return
    const link = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null
    if (!link) return
    e.preventDefault()
    navigate(parseRoute(link.getAttribute('href') ?? ''))
  })
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener('hashchange', onChange)
  window.addEventListener(ROUTE_EVENT, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener('hashchange', onChange)
    window.removeEventListener(ROUTE_EVENT, onChange)
  }
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return useMemo(() => parseRoute(hash), [hash])
}
