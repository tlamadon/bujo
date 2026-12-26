import { useState } from 'react'
import {
  addDays, addMonths, addWeeks, isClosed, isHabitDue, isoWeekKey, monthDays, monthKey,
  stripTags, weekDays, weekdayOf, type BujoEntry,
} from '../db'
import { parseDate } from '../dateUtils'
import { formatDayLong, formatMonth, formatWeekRangeShort, formatWeekday } from '../format'
import GhostRow from '../GhostRow'
import HabitsDialog from '../HabitsDialog'
import { habitCheckKey, useEntriesForDate, useHabitChecks, useHabits } from '../hooks'
import { dayRoute, monthRoute, navigate, weekRoute } from '../router'
import { compareEntries } from '../statusMeta'
import EntryList, { EntrySection, type EntryActions } from './EntryList'
import { HabitRows } from './Habits'
import Icon from './Icon'
import { entryKind, streakSpan } from './model'

export type Period = 'day' | 'week' | 'month'

/** How many entries a day's cell of the month calendar names before it counts the rest */
const MAX_SNIPPETS = 3

interface Props extends EntryActions {
  date: string
  today: string
  period: Period
  entries: BujoEntry[]
  carryCount: number
  onCapture: (date: string) => void
  onCarry: () => void
}

export default function Log({ date, today, period, entries, carryCount, onCapture, onCarry, ...actions }: Props) {
  const [filter, setFilter] = useState<'all' | 'task' | 'note'>('all')
  const [showDone, setShowDone] = useState(false)
  const displays = useEntriesForDate(date)
  const ghosts = (displays ?? []).filter(item => item.isGhost && item.ghostDoc?.date === date)
  const week = weekDays(isoWeekKey(date))
  const month = monthKey(date)
  const days = monthDays(month)
  const dayEntries = entries.filter(entry => entry.date === date)
  const byDate = new Map<string, BujoEntry[]>()
  if (period === 'month') for (const entry of entries) {
    const list = byDate.get(entry.date)
    if (list) list.push(entry)
    else byDate.set(entry.date, [entry])
  }
  const tasks = dayEntries.filter(entry => entryKind(entry) === 'task')
  const done = tasks.filter(entry => entry.status === 'completed')
  const matches = (entry: BujoEntry) => filter === 'all' || entryKind(entry) === filter
  const closed = dayEntries.filter(entry => isClosed(entry) && matches(entry))
  const openEntries = dayEntries.filter(entry => !isClosed(entry) && matches(entry))
  // What recurs is part of the day like any task: listed with them, counted with them.
  // The day's own ticks load at once; the year behind them, for the runs, a moment later.
  const [managing, setManaging] = useState(false)
  const habits = useHabits()
  const habitChecks = useHabitChecks(date, date)
  const [since, asOf] = streakSpan(date, today)
  const streakChecks = useHabitChecks(period === 'day' ? since : date, period === 'day' ? asOf : date)
  const dueHabits = period === 'day' && habits && habitChecks ? habits.filter(habit => isHabitDue(habit, date)) : []
  const isHabitDone = (habit: (typeof dueHabits)[number]) => !!habitChecks?.has(habitCheckKey(habit, date))
  const shownHabits = filter === 'note' ? [] : dueHabits
  const openHabits = shownHabits.filter(habit => !isHabitDone(habit))
  const doneHabits = shownHabits.filter(isHabitDone)
  const doneCount = done.length + dueHabits.filter(isHabitDone).length
  const taskCount = tasks.length + dueHabits.length
  const habitRows = (list: typeof dueHabits) => <HabitRows habits={list} date={date} today={today} checks={habitChecks!} streakChecks={streakChecks} onManage={() => setManaging(true)} />
  const selectPeriod = (next: Period) => navigate(next === 'day' ? dayRoute(date, today) : next === 'week' ? weekRoute(isoWeekKey(date), today) : monthRoute(month, today))
  const shift = (direction: number) => {
    if (period === 'month') navigate(monthRoute(addMonths(month, direction), today), { replace: true })
    else if (period === 'week') navigate(weekRoute(addWeeks(isoWeekKey(date), direction), today), { replace: true })
    else navigate(dayRoute(addDays(date, direction * 7), today), { replace: true })
  }
  const goToday = () => navigate(period === 'month' ? monthRoute(monthKey(today), today) : period === 'week' ? weekRoute(isoWeekKey(today), today) : dayRoute(today, today))
  const section = (title: string, dateKey: string, items: BujoEntry[]) => (
    <section className="journal-period-tasks">
      <div className="mp-section-heading"><h2>{title}</h2><button className="mp-text-button" onClick={() => onCapture(dateKey)}>Add task<Icon name="plus" size={15} /></button></div>
      <EntrySection entries={items} {...actions} empty="A little space to plan." />
    </section>
  )

  return <>
    <section className="mp-page-heading">
      <div><p className="mp-eyebrow">{formatMonth(month)}</p>
        <h1>{period === 'day' ? <>{parseDate(date).toLocaleDateString(undefined, { weekday: 'long' })}<span className="mp-heading-comma">,</span> {Number(date.slice(8))}</> : period === 'week' ? 'A week at a time.' : 'The bigger picture.'}</h1>
        <p className="mp-heading-subtitle">{period === 'day' ? 'A fresh page, at your own pace.' : period === 'week' ? 'A little intention for the days ahead.' : 'Make space for what’s coming.'}</p>
      </div>
      {period === 'day' && <div className="mp-progress" aria-label={`${doneCount} of ${taskCount} tasks complete`}>
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle cx="22" cy="22" r="19" pathLength="100" strokeDasharray={`${taskCount ? doneCount / taskCount * 100 : 0} 100`} /></svg><span>{doneCount}<small>/{taskCount}</small></span>
      </div>}
    </section>
    <div className="journal-scale">
    <div className="mp-period-switch" aria-label="Journal view">{(['day', 'week', 'month'] as const).map(value => <button key={value} aria-pressed={period === value} onClick={() => selectPeriod(value)}><Icon name={value} size={15} />{value[0].toUpperCase() + value.slice(1)}</button>)}</div>
    <div className="mp-date-tools">
      <button className="mp-icon-button" aria-label={`Previous ${period === 'month' ? 'month' : 'week'}`} onClick={() => shift(-1)}><Icon name="left" size={16} /></button>
      <span>{period === 'month' ? formatMonth(month) : formatWeekRangeShort(isoWeekKey(date), today)}</span>
      <button className="mp-today-button" onClick={goToday}>Today</button>
      <label className="journal-date-picker" title="Choose a date"><Icon name="calendar" size={17} /><input type="date" aria-label="Choose journal date" value={date} onChange={e => { if (e.target.value) navigate(dayRoute(e.target.value, today)) }} /></label>
      <button className="mp-icon-button" aria-label={`Next ${period === 'month' ? 'month' : 'week'}`} onClick={() => shift(1)}><Icon name="right" size={16} /></button>
    </div>
    </div>
    {period !== 'month' && <div className="mp-week-strip" aria-label="Choose a day">{week.map(day => <button key={day} className={`${day === date ? 'is-selected' : ''}${day === today ? ' is-today' : ''}`}
      aria-label={formatDayLong(day, today)} aria-pressed={day === date} onClick={() => navigate(dayRoute(day, today))}>
      <span>{formatWeekday(day).slice(0, 1)}</span><strong>{Number(day.slice(8))}</strong><i className={entries.some(entry => entry.date === day && !isClosed(entry)) ? 'has-entries' : ''} />
    </button>)}</div>}
    {period === 'month' && <div className="journal-month-layout">
      <div className="mp-month-grid">
        <div className="mp-month-labels">{week.map(day => <span key={day}><b>{formatWeekday(day).slice(0, 1)}</b><em>{formatWeekday(day)}</em></span>)}</div>
        <div className="mp-month-days">
          {Array.from({ length: weekdayOf(days[0]) - 1 }, (_, i) => <span key={`blank-${i}`} />)}
          {days.map(day => {
            const items = (byDate.get(day) ?? []).toSorted(compareEntries)
            return <button key={day} aria-label={`${formatDayLong(day, today)}, ${items.length} ${items.length === 1 ? 'entry' : 'entries'}`} className={day === today ? 'is-today' : ''} onClick={() => navigate(dayRoute(day, today))}>
              <span className="journal-month-num">{Number(day.slice(8))}</span><i className={items.length ? 'has-entries' : ''} />
              {/* A wide screen has room for the entries themselves. */}
              {items.length > 0 && <span className="journal-month-snippets">
                {items.slice(0, MAX_SNIPPETS).map(entry => <span key={entry._id} className={`journal-month-snippet${isClosed(entry) ? ' is-done' : ''}${entry.priority ? ' is-priority' : ''}`}>
                  <b>{isClosed(entry) ? '×' : entryKind(entry) === 'event' ? '○' : entryKind(entry) === 'note' ? '–' : '•'}</b>{entry.time ? `${entry.time} ` : ''}{stripTags(entry.body) || entry.body}
                </span>)}
                {items.length > MAX_SNIPPETS && <span className="journal-month-snippet journal-month-more">+{items.length - MAX_SNIPPETS} more</span>}
              </span>}
            </button>
          })}
        </div>
      </div>
      <div className="journal-month-side">
        {section('For this month', month, entries.filter(entry => entry.date === month))}
        <section className="mp-month-agenda"><div className="mp-section-heading"><h2>On the horizon</h2></div>
          <EntrySection entries={entries.filter(entry => days.includes(entry.date) || [...new Set(days.map(isoWeekKey))].includes(entry.date))} showDate {...actions} />
        </section>
      </div>
    </div>}
    {period === 'day' && <>
      {date === today && carryCount > 0 && <button className="mp-carry-banner" onClick={onCarry}><span className="mp-carry-icon"><Icon name="carry" size={19} /></span><span><strong>A fresh start?</strong> {carryCount} {carryCount === 1 ? 'task' : 'tasks'} to carry forward</span><Icon name="right" size={15} /></button>}
      <div className="mp-section-heading"><h2>{date === today ? 'Today’s log' : 'Daily log'}<span>{tasks.filter(entry => entry.status === 'task').length + dueHabits.filter(habit => !isHabitDone(habit)).length} open</span></h2><div className="mp-filters" aria-label="Filter entries">
        {(['all', 'task', 'note'] as const).map(value => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? 'All' : value === 'task' ? 'Tasks' : 'Notes'}</button>)}
      </div></div>
      {(openEntries.length > 0 || openHabits.length === 0) && <EntryList entries={openEntries} {...actions} />}
      {openHabits.length > 0 && habitRows(openHabits)}
      {closed.length + doneHabits.length > 0 && <div className="mp-completed"><button className="mp-completed-toggle" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}><Icon name="check" size={15} /><span>{closed.length + doneHabits.length} completed or dropped</span><Icon name={showDone ? 'down' : 'right'} size={14} /></button>{showDone && <>
        {closed.length > 0 && <EntryList entries={closed} {...actions} />}
        {doneHabits.length > 0 && habitRows(doneHabits)}
      </>}</div>}
      {ghosts.length > 0 && <details className="journal-completed journal-moved"><summary><Icon name="arrow" size={15} />{ghosts.length} moved to another page</summary><ul className="entry-list">{ghosts.map(item => <GhostRow key={item.ghostDoc!._id} display={item} />)}</ul></details>}
      {managing && <HabitsDialog onClose={() => setManaging(false)} />}
      <p className="mp-page-footnote">One thing at a time is enough.</p>
    </>}
    {period === 'week' && <>
      {section('For this week', isoWeekKey(date), entries.filter(entry => entry.date === isoWeekKey(date)))}
      <section className="mp-agenda">{week.map(day => <section key={day} className="mp-agenda-day">
        <div className="journal-agenda-head">
          <button className="mp-agenda-date" onClick={() => navigate(dayRoute(day, today))}><span className={day === today ? 'is-today' : ''}>{Number(day.slice(8))}</span><strong>{formatWeekday(day)}{day === today && <small>TODAY</small>}</strong><Icon name="right" size={15} /></button>
          <button className="journal-agenda-add" aria-label={`Add an entry on ${formatDayLong(day, today)}`} onClick={() => onCapture(day)}><Icon name="plus" size={16} /></button>
        </div>
        <EntrySection entries={entries.filter(entry => entry.date === day)} {...actions} empty="Nothing planned. Room to breathe." />
      </section>)}</section>
    </>}
  </>
}
