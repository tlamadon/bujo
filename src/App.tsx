import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import About from './About'
import { AppBarSlotContext } from './appBar'
import { useAppUpdate } from './appUpdate'
import { requestCompose } from './compose'
import Composer, { type NewEntry } from './Composer'
import DailyLog from './DailyLog'
import WeeklyLog from './WeeklyLog'
import MonthlyLog from './MonthlyLog'
import TagView from './TagView'
import CatchUp from './CatchUp'
import FutureLog from './FutureLog'
import TaskDetail from './TaskDetail'
import ShortcutsHelp from './ShortcutsHelp'
import SyncIndicator from './SyncIndicator'
import Toaster from './Toaster'
import { CatchUpIcon, DayIcon, FutureIcon, MonthIcon, Plus, TagIcon, WeekIcon } from './Icons'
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
  type Route,
  type View,
} from './router'
import { TagColorsContext } from './tagColors'
import { TodayContext, useToday } from './useToday'
import './App.css'

const VIEW_META: Record<View, { label: string; icon: ReactNode }> = {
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

/** A swipe has to be this long, quick, and mostly horizontal to turn the page */
const SWIPE_MIN_PX = 70
const SWIPE_MAX_MS = 600
/** Touches starting this close to a screen edge belong to the browser's own back gesture, where it has one */
const SWIPE_EDGE_PX = KEEPS_NO_HISTORY ? 0 : 24

const addNewEntry = ({ status, body, date, time }: NewEntry) => addEntry(date, status, body, time ? { time } : {})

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

  // ─── Swipe between days / weeks / months ─────────────────────────

  const touch = useRef<{ x: number; y: number; at: number } | null>(null)

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    const nearEdge = t.clientX < SWIPE_EDGE_PX || t.clientX > window.innerWidth - SWIPE_EDGE_PX
    // A swipe that starts on an entry is for that entry (done / later): see EntryRow
    const onRow = e.target instanceof Element && e.target.closest('.swipeable') !== null
    touch.current =
      e.touches.length === 1 && !nearEdge && !onRow && !isTyping(e.target)
        ? { x: t.clientX, y: t.clientY, at: e.timeStamp }
        : null
  }

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current
    touch.current = null
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 2 && e.timeStamp - start.at <= SWIPE_MAX_MS) {
      shift(dx < 0 ? 1 : -1)
    }
  }

  // ─── Render ──────────────────────────────────────────────────────

  let content: ReactNode
  switch (route.view) {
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
              className="app-main"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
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
