import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  UNSCHEDULED,
  addDays,
  addMonths,
  addWeeks,
  carryForwardDate,
  dateKind,
  isDayDate,
  isoWeekKey,
  monthKey,
  movesOf,
  stripTags,
  weekDays,
  weekStart,
  type BujoEntry,
} from './db'
import BarHeading from './BarHeading'
import { closeWithUndo, migrateWithUndo, rescheduleWithUndo } from './entryActions'
import { FamiliesContext } from './families'
import { formatDateValue, formatDayLong, formatWeekday } from './format'
import { useAllEntries } from './hooks'
import { Bolt, More } from './Icons'
import { relativeDayLabel, relativeMonthLabel, relativeWeekLabel } from './relativeLabel'
import { routeHash } from './router'
import TagPills from './TagPills'
import { showError } from './toast'

/** Moved this often, a task is being put off rather than planned */
const STALE_MOVES = 3

const textOf = (entry: BujoEntry) => stripTags(entry.body) || entry.body

/** The first day of whatever an entry is dated to, to order days, weeks and months together */
function startOf(date: string): string {
  switch (dateKind(date)) {
    case 'week':
      return weekStart(date)
    case 'month':
      return `${date}-01`
    default:
      return date
  }
}

function howLongAgo(date: string, today: string): string {
  switch (dateKind(date)) {
    case 'day':
      return relativeDayLabel(date, today)
    case 'week':
      return relativeWeekLabel(date, today)
    case 'month':
      return relativeMonthLabel(date, today)
    default:
      return ''
  }
}

interface Choice {
  label: string
  date: string
  /** Keyboard shortcut */
  hotkey?: string
  title?: string
}

interface Props {
  today: string
  onOpenDetail?: (entry: BujoEntry) => void
  onTagClick?: (tagName: string) => void
}

/**
 * The open tasks left behind on earlier days, weeks and months, to decide
 * one at a time: when to do it instead, or that it is done, or not worth
 * doing. The alternative — sweeping all of them onto today — makes today a
 * pile nobody planned.
 */
export default function CatchUp({ today, onOpenDetail, onTagClick }: Props) {
  const families = useContext(FamiliesContext)
  const allEntries = useAllEntries()
  const tasks = useMemo(
    () =>
      allEntries
        ?.filter((e) => e.status === 'task' && carryForwardDate(e.date, today) !== null)
        // Oldest first: what has waited longest gets decided first
        .sort((a, b) => startOf(a.date).localeCompare(startOf(b.date)) || a.createdAt - b.createdAt),
    [allEntries, today],
  )

  // The task whose choices are shown. Once it is dealt with it leaves the
  // list, and whatever takes its place is next: so the place is remembered
  // as well as the task.
  const [focus, setFocus] = useState({ id: '', index: 0 })
  const focused = tasks?.find((e) => e._id === focus.id) ?? tasks?.[Math.min(focus.index, tasks.length - 1)]
  const focusedIndex = focused && tasks ? tasks.indexOf(focused) : -1

  const focusedRow = useRef<HTMLLIElement>(null)
  const focusedId = focused?._id
  useEffect(() => {
    focusedRow.current?.scrollIntoView({ block: 'nearest' })
  }, [focusedId])

  const choices = useMemo(() => {
    const week = isoWeekKey(today)
    const tomorrow = addDays(today, 1)
    const days: Choice[] = [
      { label: 'Today', date: today, hotkey: 'T' },
      { label: 'Tomorrow', date: tomorrow, hotkey: 'M' },
      // The rest of this week, day by day
      ...weekDays(week)
        .filter((day) => day > tomorrow)
        .map((day) => ({ label: formatWeekday(day), date: day, title: formatDayLong(day, today) })),
    ]
    const noDay: Choice[] = [
      { label: 'This week', date: week, hotkey: 'W' },
      { label: 'Next week', date: addWeeks(week, 1), hotkey: 'N' },
      { label: 'This month', date: monthKey(today) },
      { label: 'Next month', date: addMonths(monthKey(today), 1) },
      { label: 'Someday', date: UNSCHEDULED, hotkey: 'S' },
    ]
    return { days, noDay }
  }, [today])

  /** Decide the focused task; the one after it becomes the focus. */
  const decide = (action: (entry: BujoEntry) => Promise<void>) => {
    if (!focused) return
    setFocus({ id: '', index: focusedIndex })
    action(focused).catch(showError)
  }
  const moveTo = (date: string) => decide((entry) => rescheduleWithUndo(entry, date))
  const step = (by: number) => {
    if (!tasks || tasks.length === 0) return
    const index = Math.min(Math.max(focusedIndex + by, 0), tasks.length - 1)
    setFocus({ id: tasks[index]._id, index })
  }

  // Keyboard: a backlog should take seconds per task, not a trip to the mouse.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keys.current = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target
      if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      if (document.querySelector('dialog[open]')) return

      const key = e.key.toLowerCase()
      const choice = [...choices.days, ...choices.noDay].find((c) => c.hotkey?.toLowerCase() === key)
      if (choice) moveTo(choice.date)
      else if (key === 'd') decide((entry) => closeWithUndo(entry, 'completed'))
      else if (key === 'x') decide((entry) => closeWithUndo(entry, 'dropped'))
      else if (key === 'j' || key === 'arrowdown') step(1)
      else if (key === 'k' || key === 'arrowup') step(-1)
      else return
      e.preventDefault()
    }
  })
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const chip = (choice: Choice) => (
    <button
      key={choice.label}
      type="button"
      className="choice"
      onClick={() => moveTo(choice.date)}
      title={choice.title ?? formatDateValue(choice.date)}
    >
      {choice.label}
      {choice.hotkey && <kbd>{choice.hotkey}</kbd>}
    </button>
  )

  return (
    <div className="catchup">
      <BarHeading>
        <h2 className="view-title">Catch up</h2>
      </BarHeading>
      <p className="view-intro">
        {tasks === undefined
          ? ' '
          : tasks.length === 0
            ? 'Nothing was left behind.'
            : `${tasks.length} open ${tasks.length === 1 ? 'task' : 'tasks'} left behind. Decide each one: when, done, or drop.`}
      </p>

      {tasks === undefined ? (
        <p className="loading">Loading…</p>
      ) : tasks.length === 0 ? (
        <p className="empty">
          All caught up. <a href={routeHash({ view: 'daily', date: null })}>Back to today</a>
        </p>
      ) : (
        <>
          <ul className="catchup-list">
            {tasks.map((task, index) => {
              const isFocused = task === focused
              const moves = movesOf(task)
              const parent = families.parentOf(task)
              const progress = families.progressOf(task)
              return (
                <li
                  key={task._id}
                  ref={isFocused ? focusedRow : undefined}
                  className={`catchup-row ${isFocused ? 'focused' : ''} ${task.priority ? 'is-priority' : ''}`}
                >
                  <div className="catchup-task">
                    <button
                      type="button"
                      className="catchup-task-main"
                      onClick={() => setFocus({ id: task._id, index })}
                      aria-expanded={isFocused}
                    >
                      <span className="catchup-text">
                        {task.priority && <span className="visually-hidden">Priority: </span>}
                        {textOf(task)}
                        {progress && (
                          <span className="epic-badge">
                            <Bolt />
                            {progress.total > 0 && `${progress.done}/${progress.total}`}
                          </span>
                        )}
                      </span>
                      <span className="catchup-meta">
                        <span>
                          {formatDateValue(task.date)} · {howLongAgo(task.date, today).toLowerCase()}
                        </span>
                        {moves > 0 && (
                          <span className={moves >= STALE_MOVES ? 'catchup-stale' : undefined}>moved {moves}×</span>
                        )}
                        {parent && (
                          <span className="catchup-parent">
                            <Bolt /> {textOf(parent)}
                          </span>
                        )}
                      </span>
                    </button>
                    {onOpenDetail && (
                      <button
                        type="button"
                        className="detail-btn"
                        onClick={() => onOpenDetail(task)}
                        aria-label={`Details: ${textOf(task)}`}
                        title="Details"
                      >
                        <More />
                      </button>
                    )}
                  </div>

                  {task.tags && task.tags.length > 0 && (
                    <div className="catchup-tags">
                      <TagPills tags={task.tags} onTagClick={onTagClick} />
                    </div>
                  )}

                  {isFocused && (
                    <div className="catchup-choices">
                      <div className="catchup-group">
                        <span className="field-label">On a day</span>
                        <div className="choice-group">
                          {choices.days.map(chip)}
                          <input
                            type="date"
                            className="catchup-date"
                            min={today}
                            value=""
                            onChange={(e) => {
                              if (isDayDate(e.target.value)) moveTo(e.target.value)
                            }}
                            aria-label="Another day"
                            title="Another day"
                          />
                        </div>
                      </div>
                      <div className="catchup-group">
                        <span className="field-label">No day yet</span>
                        <div className="choice-group">{choices.noDay.map(chip)}</div>
                      </div>
                      <div className="catchup-group">
                        <span className="field-label">Or</span>
                        <div className="choice-group">
                          <button
                            type="button"
                            className="choice choice-done"
                            onClick={() => decide((entry) => closeWithUndo(entry, 'completed'))}
                          >
                            Done<kbd>D</kbd>
                          </button>
                          <button
                            type="button"
                            className="choice choice-drop"
                            onClick={() => decide((entry) => closeWithUndo(entry, 'dropped'))}
                            title="No longer worth doing. Kept, struck through."
                          >
                            Drop<kbd>X</kbd>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>

          <div className="catchup-all">
            <button type="button" className="btn" onClick={() => migrateWithUndo(today).catch(showError)}>
              Carry all forward
            </button>
            <p className="hint">
              Without deciding: tasks from earlier days go to today, those from earlier weeks and months to the current
              one.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
