import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import About from './About'
import { useAppUpdate } from './appUpdate'
import {
  UNSCHEDULED, addEntry, addHabit, carryForwardDate, describeHabitDays, familyIndex, idTail, isClosed,
  isoWeekKey, monthKey, reopenEntry, rescheduleEntry, updateEntry, upgradeStoredEntries,
  weekStart, type BujoEntry, type EntryChanges,
} from './db'
import { closeWithUndo, deleteWithUndo, rescheduleWithUndo } from './entryActions'
import { parseDate } from './dateUtils'
import { FamiliesContext } from './families'
import { formatMonth, formatWeekRangeShort } from './format'
import { useAllEntries, useTags } from './hooks'
import {
  KEEPS_NO_HISTORY, dayRoute, defaultRoute, monthRoute, navigate, routeForDate,
  shiftRoute, useRoute, weekRoute, type Route,
} from './router'
import ShortcutsHelp from './ShortcutsHelp'
import SyncIndicator from './SyncIndicator'
import { TagColorsContext } from './tagColors'
import TaskDetail from './TaskDetail'
import Toaster from './Toaster'
import { showError, showToast } from './toast'
import { restoreSnapshot, takeSnapshot } from './undo'
import { TodayContext, useToday } from './useToday'
import CarryForward from './journal/CarryForward'
import Collections from './journal/Collections'
import EntrySheet from './journal/EntrySheet'
import Flow from './journal/Flow'
import Habits from './journal/Habits'
import Icon, { type IconName } from './journal/Icon'
import Log, { type Period } from './journal/Log'
import { editedStatus, type EntryDraft } from './journal/model'
import Search from './journal/Search'
import './App.css'
import './journal/Journal.css'

type Tab = 'journal' | 'flow' | 'habits' | 'collections'
type Overlay =
  | { kind: 'entry'; entry?: BujoEntry; date: string }
  | { kind: 'advanced'; entry: BujoEntry }
  | { kind: 'search' }
  | { kind: 'carry' }

const tabs: { id: Tab; label: string; icon: IconName; route: Route }[] = [
  { id: 'journal', label: 'Journal', icon: 'journal', route: { view: 'daily', date: null } },
  { id: 'flow', label: 'Flow', icon: 'flow', route: { view: 'flow' } },
  { id: 'collections', label: 'Collections', icon: 'collection', route: { view: 'tags', tag: null } },
]

export default function App() {
  const route = useRoute()
  const today = useToday()
  const allEntries = useAllEntries()
  const tags = useTags()
  const entries = allEntries ?? []
  const families = useMemo(() => familyIndex(allEntries ?? []), [allEntries])
  const colors = useMemo(() => new Map((tags ?? []).map(tag => [tag.name, tag.color])), [tags])
  const update = useAppUpdate()
  const [updateSnoozed, setUpdateSnoozed] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const overlayInHistory = useRef(false)
  const scroller = useRef<HTMLElement>(null)
  const lastJournal = useRef<Route>(defaultRoute('daily'))
  const lastFlow = useRef<Route>({ view: 'flow' })

  const tab: Tab = route.view === 'flow' || route.view === 'future' ? 'flow' : route.view === 'habits' ? 'habits' : route.view === 'tags' ? 'collections' : 'journal'
  const period: Period = route.view === 'weekly' ? 'week' : route.view === 'monthly' ? 'month' : 'day'
  const date = route.view === 'daily' ? route.date ?? today
    : route.view === 'weekly' ? !route.week || route.week === isoWeekKey(today) ? today : weekStart(route.week)
    : route.view === 'monthly' ? !route.month || route.month === monthKey(today) ? today : `${route.month}-01`
    : today
  const captureDate = route.view === 'weekly' ? route.week ?? isoWeekKey(today)
    : route.view === 'monthly' ? route.month ?? monthKey(today)
    : route.view === 'future' || route.view === 'tags' && route.tag ? UNSCHEDULED : date
  // On a phone the page's title sits in the top bar, where the wordmark is on a wide screen.
  const barTitle = tab === 'flow' ? route.view === 'future' ? 'Someday' : 'Coming up'
    : tab === 'habits' ? 'Recurring tasks'
    : route.view === 'tags' ? route.tag ? `#${route.tag}` : 'Collections'
    : period === 'week' ? formatWeekRangeShort(isoWeekKey(date), today)
    : period === 'month' ? formatMonth(monthKey(date))
    : <>{parseDate(date).toLocaleDateString(undefined, { weekday: 'long' })}<span className="mp-heading-comma">,</span> {Number(date.slice(8))}</>
  const barDetail = tab !== 'journal' ? null
    : period === 'week' ? `Week ${Number(isoWeekKey(date).slice(6))}`
    : period === 'day' ? parseDate(date).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null
  const carry = entries.filter(entry => entry.status === 'task' && carryForwardDate(entry.date, today) !== null)
  const visibleOverlay = overlay ?? (route.view === 'catchup' ? { kind: 'carry' as const } : null)
  const selected = visibleOverlay && 'entry' in visibleOverlay && visibleOverlay.entry
    ? entries.find(entry => idTail(entry._id) === idTail(visibleOverlay.entry!._id)) ?? visibleOverlay.entry
    : undefined

  useEffect(() => { upgradeStoredEntries().catch(showError) }, [])
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
    if (route.view === 'daily' || route.view === 'weekly' || route.view === 'monthly') lastJournal.current = route
    if (route.view === 'flow' || route.view === 'future') lastFlow.current = route
  }, [route])

  const openOverlay = useCallback((next: Overlay) => {
    if (!overlayInHistory.current && !KEEPS_NO_HISTORY) {
      window.history.pushState({ journalDialog: true }, '')
      overlayInHistory.current = true
    }
    setOverlay(next)
  }, [])
  const closeOverlay = useCallback(() => {
    setOverlay(null)
    if (overlayInHistory.current) {
      overlayInHistory.current = false
      window.history.back()
    } else if (route.view === 'catchup') navigate(dayRoute(today, today), { replace: true })
  }, [route.view, today])
  useEffect(() => {
    const onPopState = () => {
      if (overlayInHistory.current && !window.history.state?.journalDialog) {
        overlayInHistory.current = false
        setOverlay(null)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? '') || document.querySelector('dialog[open]')) return
      let handled = true
      const shortcut = tabs[Number(event.key) - 1]
      if (shortcut) navigate(shortcut.route)
      else if (event.key.toLowerCase() === 'n') openOverlay({ kind: 'entry', date: captureDate })
      else if (event.key.toLowerCase() === 't') navigate(dayRoute(today, today))
      else if (event.key.toLowerCase() === 'd') navigate(dayRoute(date, today))
      else if (event.key.toLowerCase() === 'w') navigate(weekRoute(isoWeekKey(date), today))
      else if (event.key.toLowerCase() === 'm') navigate(monthRoute(monthKey(date), today))
      else if (event.key === '?') setShowHelp(true)
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const next = shiftRoute(route, event.key === 'ArrowLeft' ? -1 : 1, today)
        if (next) navigate(next, { replace: true })
      } else handled = false
      if (handled) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [captureDate, date, openOverlay, route, today])

  const openEntry = (entry: BujoEntry) => openOverlay({ kind: 'entry', entry, date: entry.date })
  const openTag = (tag: string) => navigate({ view: 'tags', tag })
  const toggle = async (entry: BujoEntry) => {
    if (!isClosed(entry)) await closeWithUndo(entry, 'completed')
    else {
      const snapshot = await takeSnapshot([entry])
      await reopenEntry(entry)
      showToast('Entry reopened', { label: 'Undo', run: () => restoreSnapshot(snapshot) })
    }
  }
  const goTab = (item: (typeof tabs)[number]) => navigate(
    item.id === 'journal' && tab !== 'journal' ? lastJournal.current : item.id === 'flow' && tab !== 'flow' ? lastFlow.current : item.route,
  )
  const capture = () => openOverlay({ kind: 'entry', date: captureDate })
  const actions = {
    onOpen: openEntry,
    onTag: openTag,
    onToggle: async (entry: BujoEntry) => { try { await toggle(entry) } catch (err) { showError(err) } },
  }
  const save = async (draft: EntryDraft, entry?: BujoEntry) => {
    let saved: BujoEntry
    if (entry) {
      const snapshot = await takeSnapshot([entry])
      const changes: EntryChanges = {}
      if (draft.body !== entry.body) changes.body = draft.body
      const status = editedStatus(entry, draft.kind)
      if (status !== entry.status) changes.status = status
      if (draft.priority !== !!entry.priority) changes.priority = draft.priority
      if (status === 'event' && draft.time !== (entry.time ?? '')) changes.time = draft.time || null
      if (status !== entry.status && draft.kind !== 'event' && entry.time) changes.time = null
      saved = Object.keys(changes).length ? await updateEntry(entry, changes) : entry
      if (draft.date !== entry.date) saved = await rescheduleEntry(saved, draft.date)
      showToast('Changes saved', { label: 'Undo', run: () => restoreSnapshot(snapshot) })
    } else if (draft.repeat) {
      // What is to be done again and again is kept once, and ticked day by day
      const habit = await addHabit(draft.body, { start: draft.date, days: draft.repeat })
      showToast(`Added, repeating ${describeHabitDays(habit.days).toLowerCase()}`, { label: 'Show', run: () => navigate(routeForDate(draft.date, today)) })
    } else {
      saved = await addEntry(draft.date, draft.kind, draft.body, { priority: draft.priority, ...(draft.kind === 'event' && draft.time ? { time: draft.time } : {}) })
      showToast('Added to your journal', { label: 'Show', run: () => navigate(routeForDate(saved.date, today)) })
    }
    closeOverlay()
  }

  return <TodayContext.Provider value={today}><TagColorsContext.Provider value={colors}><FamiliesContext.Provider value={families}>
    <div className="journal-app journal-live" data-view={tab === 'journal' ? period : tab}>
      <div className="mp-phone">
        <header className="mp-topbar">
          <button className="mp-brand" aria-label="Go to today" onClick={() => navigate(dayRoute(today, today))}><span className="mp-brand-mark"><i /><i /><i /><i /></span><span className="mp-brand-word">bujo<span className="mp-brand-period">.</span></span></button>
          <h1 className="journal-bar-title"><span>{barTitle}</span>{barDetail && <small>{barDetail}</small>}</h1>
          {/* From tablet width the views are chosen here; on a phone, in the bar at the bottom. */}
          <nav className="journal-top-nav" aria-label="Main navigation">{tabs.map(item => <button key={item.id} aria-current={tab === item.id ? 'page' : undefined} onClick={() => goTab(item)}><Icon name={item.icon} size={18} />{item.label}</button>)}</nav>
          <div className="mp-topbar-right">
            <span className="mp-edition">a little, every day</span>
            <SyncIndicator updateAvailable={update.available} onAbout={() => setShowAbout(true)} />
            <button className="mp-icon-button" aria-label="Search entries" onClick={() => openOverlay({ kind: 'search' })}><Icon name="search" size={21} /></button>
            <button className="journal-help" aria-label="Keyboard shortcuts" onClick={() => setShowHelp(true)}>?</button>
            <button className="journal-bar-add" onClick={capture}><Icon name="plus" size={18} />New entry</button>
          </div>
        </header>
        <main className="mp-scroll" ref={scroller} id="journal-main">
          {update.available && !updateSnoozed && <div className="update-banner" role="status"><span>A new version of BuJo is ready.</span><button className="update-banner-apply" onClick={update.apply} disabled={update.applying}>{update.applying ? 'Updating…' : 'Update'}</button><button className="update-banner-later" onClick={() => setUpdateSnoozed(true)}>Later</button></div>}
          {allEntries === undefined ? <p className="journal-loading" role="status">Opening your journal…</p> : <div className="journal-page">
            {tab === 'journal' && <Log key={`${period}:${date}`} date={date} today={today} period={period} entries={entries} carryCount={carry.length} onCapture={when => openOverlay({ kind: 'entry', date: when })} onCarry={() => openOverlay({ kind: 'carry' })} {...actions} />}
            {tab === 'flow' && <Flow entries={entries} today={today} someday={route.view === 'future'} {...actions} />}
            {tab === 'habits' && <Habits today={today} />}
            {route.view === 'tags' && <Collections key={route.tag} tag={route.tag} tags={tags ?? []} entries={entries} onBack={() => navigate({ view: 'tags', tag: null })} {...actions} />}
          </div>}
        </main>
        <nav className="mp-bottom-nav" aria-label="Main navigation">{tabs.map(item => <button key={item.id} aria-current={tab === item.id ? 'page' : undefined} onClick={() => goTab(item)}><span><Icon name={item.icon} size={22} /></span>{item.label}<i /></button>)}
          <button className="journal-nav-add" aria-label="New entry" onClick={capture}><Icon name="plus" size={22} /></button>
        </nav>
        <Toaster />
      </div>
      {visibleOverlay?.kind === 'entry' && <EntrySheet key={selected ? idTail(selected._id) : visibleOverlay.date} entry={selected} today={today} defaultDate={visibleOverlay.date} defaultTag={route.view === 'tags' ? route.tag ?? undefined : undefined} tags={tags ?? []}
        onSave={save} onClose={closeOverlay} onAdvanced={entry => openOverlay({ kind: 'advanced', entry })}
        onToggle={async entry => { await toggle(entry); closeOverlay() }}
        onMove={async (entry, when) => { await rescheduleWithUndo(entry, when); closeOverlay() }}
        onDelete={async entry => { await deleteWithUndo(entry); closeOverlay() }} />}
      {visibleOverlay?.kind === 'advanced' && selected && <TaskDetail key={idTail(selected._id)} entry={selected} today={today} onClose={closeOverlay} onOpenEntry={entry => openOverlay({ kind: 'advanced', entry })} />}
      {visibleOverlay?.kind === 'search' && <Search entries={entries} onOpen={openEntry} onClose={closeOverlay} />}
      {visibleOverlay?.kind === 'carry' && <CarryForward entries={carry} today={today} onClose={closeOverlay} />}
      {showAbout && <About update={update} onClose={() => setShowAbout(false)} />}
      {showHelp && <ShortcutsHelp onClose={() => setShowHelp(false)} />}
    </div>
  </FamiliesContext.Provider></TagColorsContext.Provider></TodayContext.Provider>
}
