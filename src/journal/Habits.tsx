import { useState } from 'react'
import {
  addWeeks, describeHabitDays, habitStreak, isHabitDue, isoWeekKey, setHabitDone, weekDays, type HabitDoc,
} from '../db'
import { formatWeekday, formatWeekRangeShort } from '../format'
import HabitsDialog from '../HabitsDialog'
import { habitCheckKey, useHabitChecks, useHabits } from '../hooks'
import { navigate } from '../router'
import { showError } from '../toast'
import Icon from './Icon'
import { streakSpan } from './model'

function HabitCheck({ habit, date, today, checked, children }: {
  habit: HabitDoc; date: string; today: string; checked: boolean; children?: React.ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    setBusy(true)
    try { await setHabitDone(habit, date, !checked) } catch (err) { showError(err) } finally { setBusy(false) }
  }
  return <button aria-label={`${checked ? 'Uncheck' : 'Check'} ${habit.body} for ${date}`}
    aria-pressed={checked} disabled={busy || date > today || !isHabitDue(habit, date)} onClick={toggle}>
    {checked ? <Icon name="check" size={16} /> : children ? <Icon name="habit" size={16} /> : <span>·</span>}{children}
  </button>
}

function HabitRow({ habit, date, today, done, streak, onManage }: {
  habit: HabitDoc; date: string; today: string; done: boolean; streak: number; onManage: () => void
}) {
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (busy) return
    setBusy(true)
    try { await setHabitDone(habit, date, !done) } catch (err) { showError(err) } finally { setBusy(false) }
  }
  const repeats = describeHabitDays(habit.days).toLowerCase()
  return <li className={`mp-entry mp-entry-task journal-habit-row${done ? ' is-done' : ''}`}>
    <button className="mp-check" disabled={busy || date > today} onClick={toggle} aria-pressed={done}
      aria-label={date > today ? `${habit.body}: not due yet` : `${done ? 'Reopen' : 'Complete'} ${habit.body}`}>
      <span>{done && <Icon name="check" size={13} />}</span>
    </button>
    <div className="journal-entry-main">
      <button className="mp-entry-body" onClick={onManage} aria-label={`Edit the recurring task ${habit.body}`}>
        <span className="mp-entry-text">{habit.body}</span>
      </button>
      <div className="journal-entry-meta">
        <button className="journal-streak" onClick={() => navigate({ view: 'habits' })}
          title={`Repeats ${repeats}`} aria-label={`Repeats ${repeats}${streak > 1 ? `, done ${streak} times in a row` : ''}. Show all recurring tasks`}>
          <Icon name="repeat" size={12} />{streak > 1 && <span>{streak}</span>}
        </button>
      </div>
    </div>
  </li>
}

/**
 * Recurring tasks, as rows of a day's log: ticked like any task, each with
 * the mark of what repeats and, from two in a row, the length of its run.
 */
export function HabitRows({ habits, date, today, checks, streakChecks, onManage }: {
  habits: HabitDoc[]; date: string; today: string
  /** What was done on `date` */
  checks: ReadonlySet<string>
  /** What was done over the days a run is counted in; while it loads, no run is shown */
  streakChecks: ReadonlySet<string> | undefined
  onManage: () => void
}) {
  const [since, asOf] = streakSpan(date, today)
  return <ul className="mp-entries">{habits.map(habit => <HabitRow key={habit._id} habit={habit} date={date} today={today}
    done={checks.has(habitCheckKey(habit, date))}
    streak={streakChecks ? habitStreak(habit, day => streakChecks.has(habitCheckKey(habit, day)), asOf, since) : 0}
    onManage={onManage} />)}</ul>
}

export default function Habits({ today }: { today: string }) {
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null)
  const [managing, setManaging] = useState(false)
  const week = selectedWeek ?? isoWeekKey(today)
  const days = weekDays(week)
  const habits = useHabits()
  const checks = useHabitChecks(days[0], days[6])
  const [since, asOf] = streakSpan(today, today)
  const streakChecks = useHabitChecks(since, asOf)
  const visible = (habits ?? []).filter(habit => days.some(date => isHabitDue(habit, date)))
  const total = visible.reduce((sum, habit) => sum + days.filter(date => date <= today && isHabitDue(habit, date) && checks?.has(habitCheckKey(habit, date))).length, 0)
  return <>
    <section className="mp-page-heading"><div><p className="mp-eyebrow">DAY BY DAY</p><h1>Recurring tasks.</h1><p className="mp-heading-subtitle">What you do again and again, and how the week went.</p></div><span className="mp-heading-art"><Icon name="habit" size={34} /></span></section>
    <div className="mp-habit-summary"><div><span className="mp-eyebrow">{week === isoWeekKey(today) ? 'THIS WEEK' : 'YOUR WEEK'}</span><strong>{total}<em> done</em></strong><p>No perfect streaks needed. Just keep coming back.</p></div><div className="mp-habit-flower" aria-hidden="true">✳</div></div>
    <div className="mp-date-tools">
      <button className="mp-icon-button" aria-label="Previous week" onClick={() => setSelectedWeek(addWeeks(week, -1))}><Icon name="left" size={16} /></button>
      <span>{formatWeekRangeShort(week, today)}</span>
      <button className="mp-today-button" onClick={() => setSelectedWeek(null)}>This week</button>
      <button className="mp-icon-button" aria-label="Next week" onClick={() => setSelectedWeek(addWeeks(week, 1))}><Icon name="right" size={16} /></button>
    </div>
    <div className="mp-section-heading"><h2>The week</h2><button className="mp-text-button" onClick={() => setManaging(true)}>Manage<Icon name="right" size={13} /></button></div>
    {habits === undefined || checks === undefined ? <p className="journal-loading" role="status">Loading…</p> : visible.length === 0 ? (
      <div className="mp-empty"><Icon name="habit" size={32} /><p>Nothing recurring yet.</p><button className="journal-empty-action" onClick={() => setManaging(true)}>Add a recurring task<Icon name="plus" size={16} /></button></div>
    ) : <div className="mp-habit-cards">{visible.map(habit => {
      const due = days.filter(date => date <= today && isHabitDue(habit, date))
      const completed = due.filter(date => checks.has(habitCheckKey(habit, date))).length
      const streak = streakChecks ? habitStreak(habit, day => streakChecks.has(habitCheckKey(habit, day)), asOf, since) : 0
      return <section className="mp-habit-card" key={habit._id}>
        <header><span className="mp-habit-icon"><Icon name="habit" size={21} /></span><h3>{habit.body}</h3><span>{completed} / {due.length} days{streak > 1 && ` · ${streak} in a row`}</span></header>
        <div className="mp-habit-week">{days.map(date => <div key={date}><span className={date === today ? 'is-today' : ''}>{formatWeekday(date).slice(0, 1)}</span><HabitCheck habit={habit} date={date} today={today} checked={checks.has(habitCheckKey(habit, date))} /></div>)}</div>
      </section>
    })}</div>}
    {managing && <HabitsDialog onClose={() => setManaging(false)} />}
  </>
}
