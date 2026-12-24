import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import About from './About'
import { AppBarSlotContext } from './appBar'
import { useAppUpdate } from './appUpdate'
import { requestCompose } from './compose'
import Composer, { type NewEntry } from './Composer'
import DailyLog from './DailyLog'
import FlowView from './FlowView'
import WeeklyLog from './WeeklyLog'
import MonthlyLog from './MonthlyLog'
import TagView from './TagView'
import CatchUp from './CatchUp'
import FutureLog from './FutureLog'
import TaskDetail from './TaskDetail'
import ShortcutsHelp from './ShortcutsHelp'
import SyncIndicator from './SyncIndicator'
import Toaster from './Toaster'
import { CatchUpIcon, DayIcon, FlowIcon, FutureIcon, MonthIcon, Plus, TagIcon, WeekIcon } from './Icons'
import { FamiliesContext } from './families'
import { useAllEntries, useTags } from './hooks'
import {
  addEntry,
  carryForwardDate,
  familyIndex,
  isoWeekKey,
  monthKey,
  upgradeStoredEntries,
  type BujoEntry,
} from './db'
import {
  defaultRoute,
  KEEPS_NO_HISTORY,
  navigate,
  parseRoute,
  routeHash,
  shiftRoute,
  useRoute,
  VIEWS,
  weekRoute,
  type Route,
  type View,
} from './router'
import { TagColorsContext } from './tagColors'
import { cursorFor, motionBetween, playMotion, zoomRoute } from './zoom'
import { formatDayMedium, formatMonth, formatWeekRangeShort } from './format'
import { TodayContext, useToday } from './useToday'
import './App.css'

const VIEW_META: Record<View, { label: string; icon: ReactNode }> = {
  flow: { label: 'Flow', icon: <FlowIcon /> },
  daily: { label: 'Daily', icon: <DayIcon /> },
  weekly: { label: 'Weekly', icon: <WeekIcon /> },
  monthly: { label: 'Monthly', icon: <MonthIcon /> },
  future: { label: 'Future', icon: <FutureIcon /> },
  tags: { label: 'Tags', icon: <TagIcon /> },
}

/** What a tab's badge counts, in words: "3 open tasks today" */
function pendingLabel(view: View, count: number): string {
  const where = view === 'daily' ? 'today' : view === 'weekly' ? 'for this week' : 'for this month'
  return `${count} open ${count === 1 ? 'task' : 'tasks'} ${where}`
}

/** A swipe has to be this long, quick, and mostly horizontal to zoom */
const SWIPE_MIN_PX = 70
/** A pull past the top or the end of the page has to be this long to move through time */
const PULL_MIN_PX = 80
const SWIPE_MAX_MS = 600
/** Touches starting this close to a screen edge belong to the browser's own back gesture, where it has one */
const SWIPE_EDGE_PX = KEEPS_NO_HISTORY ? 0 : 24

const addNewEntry = ({ status, body, date, time }: NewEntry) => addEntry(date, status, body, time ? { time } : {})

/** A day, a week or a month, named in a few words: what a pull would go to */
function periodLabel(route: Route, today: string): string {
  switch (route.view) {
    case 'daily':
      return formatDayMedium(route.date ?? today, today)
    case 'weekly':
      return formatWeekRangeShort(route.week ?? isoWeekKey(today), today)
    case 'monthly':
      return formatMonth(route.month ?? monthKey(today))
    default:
      return ''
  }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
}

export default function App() {
  const route = useRoute()
  const today = useToday()
  const [detailEntry, setDetailEntry] = useState<BujoEntry | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const update = useAppUpdate()
  // "Later" puts the notice away until the app is next opened
  const [updateSnoozed, setUpdateSnoozed] = useState(false)
  // Where the app bar shows the heading of the view on screen, on a phone
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null)

  const tags = useTags()
  const tagColors = useMemo(() => new Map((tags ?? []).map((t) => [t.name, t.color])), [tags])

  // Which entries are subtasks of which: rows show it, wherever they are.
  const allEntries = useAllEntries()
  const families = useMemo(() => familyIndex(allEntries ?? []), [allEntries])

  // Open tasks left behind on earlier days, weeks and months: shown as a
  // count in the bar, from any view, leading to the catch-up screen.
  const leftBehind = useMemo(
    () => (allEntries ?? []).filter((e) => e.status === 'task' && carryForwardDate(e.date, today) !== null).length,
    [allEntries, today],
  )

  // What is still to do, shown as a badge on each tab. Each open task counts
  // once, where it is dated: on today, in this week as a whole, or in this
  // month as a whole. A task on Wednesday is Wednesday's, not also the
  // week's and the month's — three overlapping totals would say very little.
  const pending = useMemo(() => {
    const dates: Partial<Record<View, string>> = {
      daily: today,
      weekly: isoWeekKey(today),
      monthly: monthKey(today),
    }
    const open = (allEntries ?? []).filter((e) => e.status === 'task')
    return (view: View) => (dates[view] ? open.filter((e) => e.date === dates[view]).length : 0)
  }, [allEntries, today])

  // Entries from before goals became ordinary tasks are read as tasks either
  // way; this stores them so. It finds nothing to do on every later start.
  useEffect(() => {
    upgradeStoredEntries().catch(() => {})
  }, [])

  // ─── Navigation ──────────────────────────────────────────────────

  // Each view remembers where it was, so switching tabs and back does not
  // lose the day (or week, or tag) being looked at.
  const lastHash = useRef<Partial<Record<Route['view'], string>>>({})
  useEffect(() => {
    lastHash.current[route.view] = routeHash(route)
  }, [route])

  const goToView = useCallback(
    (view: View) => {
      const remembered = lastHash.current[view]
      // Choosing the view you are already on means "take me back to now".
      if (view === route.view || !remembered) navigate(defaultRoute(view))
      else navigate(parseRoute(remembered))
    },
    [route.view],
  )

  const shift = useCallback(
    (dir: number) => {
      const next = shiftRoute(route, dir, today)
      if (next) navigate(next, { replace: true })
    },
    [route, today],
  )

  const navigateToTag = useCallback((tag: string) => navigate({ view: 'tags', tag }), [])

  // ─── Details panel ───────────────────────────────────────────────

  // Opening the panel adds a history entry, so the browser's (and Android's)
  // Back button closes it instead of leaving the page. Not where no history
  // is kept (see KEEPS_NO_HISTORY): there is no Back button there.
  const detailInHistory = useRef(false)

  const openDetail = useCallback((entry: BujoEntry) => {
    // Going from one entry to another inside the panel is still one "Back"
    if (!detailInHistory.current && !KEEPS_NO_HISTORY) {
      window.history.pushState({ detail: true }, '')
      detailInHistory.current = true
    }
    setDetailEntry(entry)
  }, [])

  const closeDetail = useCallback(() => {
    setDetailEntry(null)
    if (detailInHistory.current) {
      detailInHistory.current = false
      window.history.back()
    }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      if (detailInHistory.current && !window.history.state?.detail) {
        detailInHistory.current = false
        setDetailEntry(null)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // ─── Keyboard shortcuts ──────────────────────────────────────────

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (isTyping(e.target) || document.querySelector('dialog[open]')) return

      const viewIndex = Number(e.key) - 1
      if (VIEWS[viewIndex]) {
        goToView(VIEWS[viewIndex])
      } else if (e.key === '?') {
        setShowHelp(true)
      } else if (route.view === 'catchup') {
        // That screen has its own keys (T is "today" there, but for the task)
        return
      } else if (e.key === 'ArrowLeft') {
        shift(-1)
      } else if (e.key === 'ArrowRight') {
        shift(1)
      } else if (e.key === 't' || e.key === 'T') {
        navigate(defaultRoute(route.view), { replace: true })
      } else if (e.key === 'n' || e.key === 'N') {
        requestCompose()
      } else {
        return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goToView, shift, route.view])

  // ─── Zoom and time, by touch ─────────────────────────────────────
  //
  // The month, the week and the day are one thing at three zooms (zoom.ts).
  // A swipe to the side goes between them: towards the left to go in, from
  // the month to the week to the day, and towards the right to come back out.
  // Up and down is time: pulling down past the top of the page goes to the
  // day (or week, or month) before, pulling up past its end to the one after.

  // The day in focus: where zooming in goes. It follows what is on screen.
  const [cursorWas, setCursor] = useState<string | null>(null)
  const cursor = cursorFor(route, cursorWas, today)
  if (cursor !== cursorWas) setCursor(cursor)

  /** What the page does once the move asked for has happened: start at its top, or show the day in focus */
  const arrival = useRef<'top' | 'focus' | null>(null)

  const zoom = useCallback(
    (dir: 1 | -1) => {
      const next = zoomRoute(route, dir, cursor, today)
      if (!next) return
      arrival.current = next.view === 'weekly' && dir > 0 ? 'focus' : 'top'
      navigate(next, { replace: true })
    },
    [route, cursor, today],
  )

  const pull = useCallback(
    (dir: 1 | -1) => {
      const next = shiftRoute(route, dir, today)
      if (!next) return
      arrival.current = 'top'
      navigate(next, { replace: true })
    },
    [route, today],
  )

  /** A day picked in the month: zoom into its week, with that day in focus */
  const zoomToDay = useCallback(
    (day: string) => {
      setCursor(day)
      arrival.current = 'focus'
      navigate(weekRoute(isoWeekKey(day), today))
    },
    [today],
  )

  // The page arrives from where the move came from, however it was asked
  // for: a swipe, a tap on a day, the arrows, a tab.
  const mainRef = useRef<HTMLElement>(null)
  const shownRoute = useRef(route)
  useLayoutEffect(() => {
    const from = shownRoute.current
    shownRoute.current = route
    const how = arrival.current
    arrival.current = null
    if (how) window.scrollTo(0, 0)
    if (from !== route) {
      const motion = motionBetween(from, route, today)
      if (motion) playMotion(mainRef.current, motion)
    }
    if (how !== 'focus') return
    // On a phone the week is a column of days, and the one in focus may be far down it
    const reveal = () => document.querySelector('.week-day.focus')?.scrollIntoView({ block: 'center' })
    reveal()
    // …and a little further once the days above it have their entries
    const again = window.setTimeout(reveal, 250)
    return () => window.clearTimeout(again)
  }, [route, today])

  const touch = useRef<{
    x: number
    y: number
    at: number
    /** Not on an entry, nor at the screen's edge: free for a swipe to the side */
    sideways: boolean
    atTop: boolean
    atBottom: boolean
  } | null>(null)

  // What a pull would go to, shown while pulling. Set by hand rather than by
  // rendering: it follows the finger, and nothing else on the page changes.
  const hintTop = useRef<HTMLDivElement>(null)
  const hintBottom = useRef<HTMLDivElement>(null)

  const showHint = (dir: -1 | 0 | 1, progress: number) => {
    for (const [el, at] of [
      [hintTop.current, -1],
      [hintBottom.current, 1],
    ] as const) {
      if (!el) continue
      el.style.opacity = dir === at ? String(Math.min(1, progress)) : '0'
      el.classList.toggle('armed', dir === at && progress >= 1)
    }
  }

  /** Which way a movement pulls through time, if it does: -1 back, 1 on */
  const pullOf = (start: NonNullable<typeof touch.current>, dx: number, dy: number): -1 | 0 | 1 => {
    if (Math.abs(dy) <= Math.abs(dx) * 1.5) return 0
    if (dy > 0 && start.atTop) return -1
    if (dy < 0 && start.atBottom) return 1
    return 0
  }

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    const nearEdge = t.clientX < SWIPE_EDGE_PX || t.clientX > window.innerWidth - SWIPE_EDGE_PX
    // A swipe that starts on an entry is for that entry (done / later): see EntryRow
    const onRow = e.target instanceof Element && e.target.closest('.swipeable') !== null
    // With the new-entry box open the page stays put: what is typed is for it
    const free = e.touches.length === 1 && !isTyping(e.target) && !document.querySelector('form.composer')
    touch.current = free
      ? {
          x: t.clientX,
          y: t.clientY,
          at: e.timeStamp,
          sideways: !nearEdge && !onRow,
          atTop: window.scrollY <= 0,
          atBottom: window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
        }
      : null
    if (!free) return
    const before = shiftRoute(route, -1, today)
    const after = shiftRoute(route, 1, today)
    if (hintTop.current) hintTop.current.textContent = before ? periodLabel(before, today) : ''
    if (hintBottom.current) hintBottom.current.textContent = after ? periodLabel(after, today) : ''
  }

  const onTouchMove = (e: React.TouchEvent) => {
    const start = touch.current
    if (!start || !shiftRoute(route, 1, today)) return
    if (e.touches.length !== 1) {
      touch.current = null
      showHint(0, 0)
      return
    }
    const t = e.touches[0]
    const dy = t.clientY - start.y
    showHint(pullOf(start, t.clientX - start.x, dy), Math.abs(dy) / PULL_MIN_PX)
  }

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current
    touch.current = null
    showHint(0, 0)
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    const sideways =
      Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 2 && e.timeStamp - start.at <= SWIPE_MAX_MS
    if (sideways) {
      if (start.sideways) zoom(dx < 0 ? 1 : -1)
      return
    }
    const through = pullOf(start, dx, dy)
    if (through !== 0 && Math.abs(dy) >= PULL_MIN_PX) pull(through)
  }

  // ─── Render ──────────────────────────────────────────────────────

  let content: ReactNode
  switch (route.view) {
    case 'flow':
      content = <FlowView today={today} onOpenDetail={openDetail} onTagClick={navigateToTag} />
      break
    case 'daily':
      content = (
        <DailyLog date={route.date ?? today} today={today} onOpenDetail={openDetail} onTagClick={navigateToTag} />
      )
      break
    case 'weekly':
      content = (
        <WeeklyLog
          week={route.week ?? isoWeekKey(today)}
          today={today}
          focusDay={cursor}
          onOpenDetail={openDetail}
          onTagClick={navigateToTag}
        />
      )
      break
    case 'monthly':
      content = (
        <MonthlyLog
          month={route.month ?? monthKey(today)}
          today={today}
          focusDay={cursor}
          onDayClick={zoomToDay}
          onOpenDetail={openDetail}
          onTagClick={navigateToTag}
        />
      )
      break
    case 'future':
      content = <FutureLog onOpenDetail={openDetail} onTagClick={navigateToTag} />
      break
    case 'tags':
      content = <TagView tag={route.tag} onOpenDetail={openDetail} onTagClick={navigateToTag} />
      break
    case 'catchup':
      content = <CatchUp today={today} onOpenDetail={openDetail} onTagClick={navigateToTag} />
      break
  }

  // The "+" of the phone's tab bar opens the new-entry box of the view on
  // screen. Views with none of their own (they add from each section, or not
  // at all) get one here, so that it always has something to open.
  let composer: ReactNode = null
  switch (route.view) {
    case 'weekly':
      composer = (
        <Composer
          barOnly
          placeholder="New task for the week…"
          defaultDate={route.week ?? isoWeekKey(today)}
          onAdd={addNewEntry}
        />
      )
      break
    case 'monthly':
      composer = (
        <Composer
          barOnly
          placeholder="New task for the month…"
          defaultDate={route.month ?? monthKey(today)}
          onAdd={addNewEntry}
        />
      )
      break
    case 'tags':
    case 'catchup':
      // (A tag's own page has its box, which adds to the tag)
      if (route.view === 'tags' && route.tag) break
      composer = <Composer barOnly withKind placeholder="New entry for today…" defaultDate={today} onAdd={addNewEntry} />
      break
  }

  return (
    <TodayContext.Provider value={today}>
      <TagColorsContext.Provider value={tagColors}>
        <FamiliesContext.Provider value={families}>
          <div className="app" data-view={route.view}>
            <header className="app-bar">
              <div className="app-brand">
                <a className="app-title" href={routeHash(defaultRoute('daily'))} title="Today">
                  BuJo
                </a>
                <button
                  type="button"
                  className={`app-version ${update.available ? 'has-update' : ''}`}
                  onClick={() => setShowAbout(true)}
                  aria-label={`Version ${__APP_VERSION__}${update.available ? ', update available' : ''}. About and updates`}
                  title={update.available ? 'A new version is ready' : 'About and updates'}
                >
                  v{__APP_VERSION__}
                </button>
              </div>

              <nav className="view-nav" aria-label="Views">
                {VIEWS.map((view, i) => (
                  <a
                    key={view}
                    href={routeHash(defaultRoute(view))}
                    aria-current={route.view === view ? 'page' : undefined}
                    title={`${VIEW_META[view].label}${pending(view) > 0 ? ` · ${pendingLabel(view, pending(view))}` : ''} (${i + 1})`}
                    onClick={(e) => {
                      // Leave "open in new tab" and friends to the browser
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                      e.preventDefault()
                      goToView(view)
                    }}
                  >
                    <span className="view-nav-icon">
                      {VIEW_META[view].icon}
                      {pending(view) > 0 && (
                        <span className="view-nav-badge" aria-hidden="true">
                          {pending(view) > 99 ? '99+' : pending(view)}
                        </span>
                      )}
                    </span>
                    <span>{VIEW_META[view].label}</span>
                    {/* The badge is decoration; this says the same in words */}
                    {pending(view) > 0 && <span className="visually-hidden">, {pendingLabel(view, pending(view))}</span>}
                  </a>
                ))}
                {/* On a phone, where this is the tab bar: the new-entry box of the view on screen */}
                <button
                  type="button"
                  className="view-nav-add"
                  // The focus stays where it is, so a box already open is not taken for left
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={requestCompose}
                  aria-label="New entry"
                  title="New entry (N)"
                >
                  <Plus />
                </button>
              </nav>

              {/* On a phone: the heading of the view on screen (see BarHeading) */}
              <div className="app-bar-slot" ref={setBarSlot} />

              <div className="app-bar-end">
                {leftBehind > 0 && (
                  <a
                    className="catchup-pill"
                    href={routeHash({ view: 'catchup' })}
                    aria-current={route.view === 'catchup' ? 'page' : undefined}
                    aria-label={`Catch up: ${leftBehind} open ${leftBehind === 1 ? 'task' : 'tasks'} left behind`}
                    title={`${leftBehind} open ${leftBehind === 1 ? 'task' : 'tasks'} left behind — catch up`}
                  >
                    <CatchUpIcon />
                    {leftBehind}
                  </a>
                )}
                <SyncIndicator updateAvailable={update.available} onAbout={() => setShowAbout(true)} />
                <button
                  type="button"
                  className="help-btn"
                  onClick={() => setShowHelp(true)}
                  aria-label="Keyboard shortcuts"
                  title="Keyboard shortcuts (?)"
                >
                  ?
                </button>
              </div>
            </header>

            <main
              ref={mainRef}
              className="app-main"
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
              onTouchCancel={() => {
                touch.current = null
                showHint(0, 0)
              }}
            >
              {update.available && !updateSnoozed && (
                <div className="update-banner" role="status">
                  <span>A new version of BuJo is ready.</span>
                  <button type="button" className="update-banner-apply" onClick={update.apply} disabled={update.applying}>
                    {update.applying ? 'Updating…' : 'Update'}
                  </button>
                  <button type="button" className="update-banner-later" onClick={() => setUpdateSnoozed(true)}>
                    Later
                  </button>
                </div>
              )}
              <AppBarSlotContext.Provider value={barSlot}>{content}</AppBarSlotContext.Provider>
              {composer}
            </main>

            {/* While pulling past the top or the end of the page: where letting go would take it */}
            <div ref={hintTop} className="pull-hint pull-hint-top" aria-hidden="true" />
            <div ref={hintBottom} className="pull-hint pull-hint-bottom" aria-hidden="true" />

            <Toaster />
            {detailEntry && (
              // Keyed: a different entry is a fresh panel, not this one with stale fields
              <TaskDetail
                key={detailEntry._id}
                entry={detailEntry}
                today={today}
                onClose={closeDetail}
                onOpenEntry={openDetail}
              />
            )}
            {showHelp && <ShortcutsHelp onClose={() => setShowHelp(false)} />}
            {showAbout && <About update={update} onClose={() => setShowAbout(false)} />}
          </div>
        </FamiliesContext.Provider>
      </TagColorsContext.Provider>
    </TodayContext.Provider>
  )
}
