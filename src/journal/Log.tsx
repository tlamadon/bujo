import { useState } from 'react'
import {
  addDays, addMonths, addWeeks, isClosed, isoWeekKey, monthDays, monthKey,
  weekDays, weekdayOf, type BujoEntry,
} from '../db'
import { parseDate } from '../dateUtils'
import { formatDayLong, formatMonth, formatWeekRangeShort, formatWeekday } from '../format'
import GhostRow from '../GhostRow'
import { useEntriesForDate } from '../hooks'
import { dayRoute, monthRoute, navigate, weekRoute } from '../router'
import EntryList, { EntrySection, type EntryActions } from './EntryList'
import { DailyHabits } from './Habits'
import Icon from './Icon'
import { entryKind } from './model'

export type Period = 'day' | 'week' | 'month'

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
  const tasks = dayEntries.filter(entry => entryKind(entry) === 'task')
  const done = tasks.filter(entry => entry.status === 'completed')
  const matches = (entry: BujoEntry) => filter === 'all' || entryKind(entry) === filter
  const closed = dayEntries.filter(entry => isClosed(entry) && matches(entry))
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
      {period === 'day' && <div className="mp-progress" aria-label={`${done.length} of ${tasks.length} tasks complete`}>
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle cx="22" cy="22" r="19" pathLength="100" strokeDasharray={`${tasks.length ? done.length / tasks.length * 100 : 0} 100`} /></svg><span>{done.length}<small>/{tasks.length}</small></span>
      </div>}
    </section>
    <div className="mp-period-switch" aria-label="Journal view">{(['day', 'week', 'month'] as const).map(value => <button key={value} aria-pressed={period === value} onClick={() => selectPeriod(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}</div>
    <div className="mp-date-tools">
      <button className="mp-icon-button" aria-label={`Previous ${period === 'month' ? 'month' : 'week'}`} onClick={() => shift(-1)}><Icon name="left" size={16} /></button>
      <span>{period === 'month' ? formatMonth(month) : formatWeekRangeShort(isoWeekKey(date), today)}</span>
      <button className="mp-today-button" onClick={goToday}>Today</button>
      <label className="journal-date-picker" title="Choose a date"><Icon name="calendar" size={17} /><input type="date" aria-label="Choose journal date" value={date} onChange={e => { if (e.target.value) navigate(dayRoute(e.target.value, today)) }} /></label>
      <button className="mp-icon-button" aria-label={`Next ${period === 'month' ? 'month' : 'week'}`} onClick={() => shift(1)}><Icon name="right" size={16} /></button>
    </div>
    {period !== 'month' && <div className="mp-week-strip" aria-label="Choose a day">{week.map(day => <button key={day} className={`${day === date ? 'is-selected' : ''}${day === today ? ' is-today' : ''}`}
      aria-label={formatDayLong(day, today)} aria-pressed={day === date} onClick={() => navigate(dayRoute(day, today))}>
      <span>{formatWeekday(day).slice(0, 1)}</span><strong>{Number(day.slice(8))}</strong><i className={entries.some(entry => entry.date === day && !isClosed(entry)) ? 'has-entries' : ''} />
    </button>)}</div>}
    {period === 'month' && <div className="mp-month-grid">
      <div className="mp-month-labels">{week.map(day => <span key={day}>{formatWeekday(day).slice(0, 1)}</span>)}</div>
      <div className="mp-month-days">
        {Array.from({ length: weekdayOf(days[0]) - 1 }, (_, i) => <span key={`blank-${i}`} />)}
        {days.map(day => <button key={day} aria-label={formatDayLong(day, today)} className={day === today ? 'is-today' : ''} onClick={() => navigate(dayRoute(day, today))}>
          {Number(day.slice(8))}<i className={entries.some(entry => entry.date === day) ? 'has-entries' : ''} />
        </button>)}
      </div>
    </div>}
    {period === 'day' && <>
      {date === today && carryCount > 0 && <button className="mp-carry-banner" onClick={onCarry}><span className="mp-carry-icon"><Icon name="carry" size={19} /></span><span><strong>A fresh start?</strong> {carryCount} {carryCount === 1 ? 'task' : 'tasks'} to carry forward</span><Icon name="right" size={15} /></button>}
      <div className="mp-section-heading"><h2>{date === today ? 'Today’s log' : 'Daily log'}<span>{tasks.filter(entry => entry.status === 'task').length} open</span></h2><div className="mp-filters" aria-label="Filter entries">
        {(['all', 'task', 'note'] as const).map(value => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? 'All' : value === 'task' ? 'Tasks' : 'Notes'}</button>)}
      </div></div>
      <EntryList entries={dayEntries.filter(entry => !isClosed(entry) && matches(entry))} {...actions} />
      {closed.length > 0 && <div className="mp-completed"><button className="mp-completed-toggle" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}><Icon name="check" size={15} /><span>{closed.length} completed or dropped</span><Icon name={showDone ? 'down' : 'right'} size={14} /></button>{showDone && <EntryList entries={closed} {...actions} />}</div>}
      {ghosts.length > 0 && <details className="journal-completed journal-moved"><summary><Icon name="arrow" size={15} />{ghosts.length} moved to another page</summary><ul className="entry-list">{ghosts.map(item => <GhostRow key={item.ghostDoc!._id} display={item} />)}</ul></details>}
      <DailyHabits date={date} today={today} onViewAll={() => navigate({ view: 'habits' })} />
      <p className="mp-page-footnote">One thing at a time is enough.</p>
    </>}
    {period === 'week' && <>
      {section('For this week', isoWeekKey(date), entries.filter(entry => entry.date === isoWeekKey(date)))}
      <section className="mp-agenda">{week.map(day => <section key={day} className="mp-agenda-day">
        <button className="mp-agenda-date" onClick={() => navigate(dayRoute(day, today))}><span className={day === today ? 'is-today' : ''}>{Number(day.slice(8))}</span><strong>{formatWeekday(day)}{day === today && <small>TODAY</small>}</strong><Icon name="right" size={15} /></button>
        <EntrySection entries={entries.filter(entry => entry.date === day)} {...actions} empty="Nothing planned. Room to breathe." />
      </section>)}</section>
    </>}
    {period === 'month' && <>
      {section('For this month', month, entries.filter(entry => entry.date === month))}
      <section className="mp-month-agenda"><div className="mp-section-heading"><h2>On the horizon</h2></div>
        <EntrySection entries={entries.filter(entry => days.includes(entry.date) || [...new Set(days.map(isoWeekKey))].includes(entry.date))} showDate {...actions} />
      </section>
    </>}
  </>
}
