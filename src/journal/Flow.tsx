import { useState } from 'react'
import { UNSCHEDULED, addDays, dateKind, isClosed, isHabitDue, isoWeekKey, monthKey, type BujoEntry } from '../db'
import { formatDayMedium, formatMonth, formatWeekRangeShort } from '../format'
import HabitsDialog from '../HabitsDialog'
import { habitCheckKey, useHabitChecks, useHabits } from '../hooks'
import { navigate } from '../router'
import { EntrySection, type EntryActions } from './EntryList'
import { HabitRows } from './Habits'
import Icon from './Icon'
import { flowSections, streakSpan, type FlowSectionId } from './model'

const TITLES: Record<FlowSectionId, string> = { today: 'Today', week: 'This week', month: 'This month', later: 'Later' }
const EMPTY: Record<FlowSectionId, string> = {
  today: 'Nothing for today.',
  week: 'Nothing else this week.',
  month: 'Nothing else this month.',
  later: '',
}

export default function Flow({ entries, today, someday, ...actions }: EntryActions & {
  entries: BujoEntry[]; today: string; someday: boolean
}) {
  const [managing, setManaging] = useState(false)
  // Today's recurring tasks that are still open: part of what is next, like any task of today
  const habits = useHabits()
  const habitChecks = useHabitChecks(today, today)
  const [since, asOf] = streakSpan(today, today)
  const streakChecks = useHabitChecks(since, asOf)
  const openHabits = habits && habitChecks
    ? habits.filter(habit => isHabitDue(habit, today) && !habitChecks.has(habitCheckKey(habit, today)))
    : []
  /** A date's name inside its section: the section already says which week or month it is */
  const label = (date: string) => date === isoWeekKey(today) ? 'For the week'
    : date === monthKey(today) ? 'For the month'
    : date === addDays(today, 1) ? 'Tomorrow'
    : dateKind(date) === 'week' ? `Week of ${formatWeekRangeShort(date, today)}`
    : dateKind(date) === 'month' ? formatMonth(date)
    : formatDayMedium(date, today)

  return <>
    <section className="mp-page-heading"><div><p className="mp-eyebrow">A LITTLE PERSPECTIVE</p><h1>Let it flow.</h1><p className="mp-heading-subtitle">What’s next, without the noise.</p></div><span className="mp-heading-art"><Icon name="flow" size={30} /></span></section>
    <div className="mp-period-switch mp-two-options">
      <button aria-pressed={!someday} onClick={() => navigate({ view: 'flow' })}>Coming up</button>
      <button aria-pressed={someday} onClick={() => navigate({ view: 'future' })}>Someday</button>
    </div>
    <div className="mp-flow-intro"><Icon name={someday ? 'pen' : 'sun'} size={20} /><p>{someday ? 'Good ideas don’t always need a date.' : 'The closer it is, the clearer it gets.'}</p></div>
    {someday ? <EntrySection entries={entries.filter(entry => entry.date === UNSCHEDULED)} {...actions} /> : flowSections(entries, today).map(section => {
      const todayHabits = section.id === 'today' ? openHabits : []
      // Ahead of today only what is still open is "next"; today keeps what was done, folded away
      const habitRows = todayHabits.length > 0 && <HabitRows habits={todayHabits} date={today} today={today} checks={habitChecks!} streakChecks={streakChecks} onManage={() => setManaging(true)} />
      const groups = section.groups.filter(group => section.id === 'today' ? group.entries.length > 0 || todayHabits.length > 0 : group.entries.some(entry => !isClosed(entry)))
      const empty = groups.length === 0
      return <section className="mp-flow-section" key={section.id}>
        <div className="mp-flow-heading"><i /><h2>{TITLES[section.id]}</h2></div>
        {empty && <p className="journal-flow-empty">{EMPTY[section.id]}</p>}
        {groups.map(group => <div className="journal-flow-group" key={group.date}>
          {section.id !== 'today' && <button className="journal-flow-date" disabled={dateKind(group.date) !== 'day'}
            onClick={() => navigate({ view: 'daily', date: group.date })}>{label(group.date)}</button>}
          <EntrySection entries={group.entries} after={section.id === 'today' && habitRows} {...actions} />
        </div>)}
      </section>
    })}
    {managing && <HabitsDialog onClose={() => setManaging(false)} />}
  </>
}
