import { useState } from 'react'
import { addWeeks, isHabitDue, isoWeekKey, setHabitDone, weekDays, type HabitDoc } from '../db'
import { formatWeekday, formatWeekRangeShort } from '../format'
import HabitsDialog from '../HabitsDialog'
import { habitCheckKey, useHabitChecks, useHabits } from '../hooks'
import { showError } from '../toast'
import Icon from './Icon'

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

export function DailyHabits({ date, today, onViewAll }: { date: string; today: string; onViewAll: () => void }) {
  const habits = useHabits()
  const checks = useHabitChecks(date, date)
  const due = (habits ?? []).filter(habit => isHabitDue(habit, date))
  return <section className="mp-daily-habits">
    <div className="mp-section-heading"><h2>Small rituals</h2><button className="mp-text-button" onClick={onViewAll}>{due.length ? 'See all' : 'Add a habit'}<Icon name="right" size={13} /></button></div>
    {due.length > 0 && checks ? <div className="mp-habit-pills">{due.map(habit => <HabitCheck key={`${habit._id}:${date}`} habit={habit} date={date} today={today} checked={checks.has(habitCheckKey(habit, date))}>{habit.body}</HabitCheck>)}</div> : <p className="journal-muted">{habits === undefined || checks === undefined ? 'Loading rituals…' : 'A little time for yourself.'}</p>}
  </section>
}

export default function Habits({ today }: { today: string }) {
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null)
  const [managing, setManaging] = useState(false)
  const week = selectedWeek ?? isoWeekKey(today)
  const days = weekDays(week)
  const habits = useHabits()
  const checks = useHabitChecks(days[0], days[6])
  const visible = (habits ?? []).filter(habit => days.some(date => isHabitDue(habit, date)))
  const total = visible.reduce((sum, habit) => sum + days.filter(date => date <= today && isHabitDue(habit, date) && checks?.has(habitCheckKey(habit, date))).length, 0)
  return <>
    <section className="mp-page-heading"><div><p className="mp-eyebrow">PROGRESS, AT YOUR PACE</p><h1>Small rituals.</h1><p className="mp-heading-subtitle">Good days grow from little things.</p></div><span className="mp-heading-art"><Icon name="habit" size={34} /></span></section>
    <div className="mp-habit-summary"><div><span className="mp-eyebrow">{week === isoWeekKey(today) ? 'THIS WEEK' : 'YOUR WEEK'}</span><strong>{total}<em> moments for you</em></strong><p>No perfect streaks needed. Just keep coming back.</p></div><div className="mp-habit-flower" aria-hidden="true">✳</div></div>
    <div className="mp-date-tools">
      <button className="mp-icon-button" aria-label="Previous week" onClick={() => setSelectedWeek(addWeeks(week, -1))}><Icon name="left" size={16} /></button>
      <span>{formatWeekRangeShort(week, today)}</span>
      <button className="mp-today-button" onClick={() => setSelectedWeek(null)}>This week</button>
      <button className="mp-icon-button" aria-label="Next week" onClick={() => setSelectedWeek(addWeeks(week, 1))}><Icon name="right" size={16} /></button>
    </div>
    <div className="mp-section-heading"><h2>Your weekly rhythm</h2><button className="mp-text-button" onClick={() => setManaging(true)}>Manage habits<Icon name="right" size={13} /></button></div>
    {habits === undefined || checks === undefined ? <p className="journal-loading" role="status">Loading rituals…</p> : visible.length === 0 ? (
      <div className="mp-empty"><Icon name="habit" size={32} /><p>Start with one small ritual.</p><button className="journal-empty-action" onClick={() => setManaging(true)}>Add a habit<Icon name="plus" size={16} /></button></div>
    ) : <div className="mp-habit-cards">{visible.map(habit => {
      const due = days.filter(date => date <= today && isHabitDue(habit, date))
      const completed = due.filter(date => checks.has(habitCheckKey(habit, date))).length
      return <section className="mp-habit-card" key={habit._id}>
        <header><span className="mp-habit-icon"><Icon name="habit" size={21} /></span><h3>{habit.body}</h3><span>{completed} / {due.length} days</span></header>
        <div className="mp-habit-week">{days.map(date => <div key={date}><span className={date === today ? 'is-today' : ''}>{formatWeekday(date).slice(0, 1)}</span><HabitCheck habit={habit} date={date} today={today} checked={checks.has(habitCheckKey(habit, date))} /></div>)}</div>
      </section>
    })}</div>}
    <p className="mp-ritual-note"><Icon name="habit" size={20} /><span>Some days, showing up is the whole achievement.</span></p>
    {managing && <HabitsDialog onClose={() => setManaging(false)} />}
  </>
}
