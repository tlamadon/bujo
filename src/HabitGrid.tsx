import { useContext, useState } from 'react'
import { describeHabitDays, isHabitDue, monthDays, setHabitDone, weekdayOf, type HabitDoc } from './db'
import { formatDayLong } from './format'
import HabitsDialog from './HabitsDialog'
import { habitCheckKey, useHabitChecks, useHabits } from './hooks'
import { showError } from './toast'
import { TodayContext } from './useToday'

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

interface CardProps {
  habit: HabitDoc
  days: string[]
  checks: ReadonlySet<string>
}

/** One habit over one month: a small calendar, a day filled in when it was done. */
function HabitCard({ habit, days, checks }: CardProps) {
  const today = useContext(TodayContext)
  const isDone = (day: string) => checks.has(habitCheckKey(habit, day))
  // Out of the days it was for, up to today
  const asked = days.filter((day) => day <= today && isHabitDue(habit, day))
  const done = days.filter(isDone).length

  return (
    <section className="habit-card">
      <header>
        <h4>{habit.body}</h4>
        <span className="habit-card-count" title={`Done on ${done} of the ${asked.length} days it was for so far`}>
          {done}/{asked.length}
        </span>
      </header>
      <p className="habit-card-days">{describeHabitDays(habit.days)}</p>
      <div className="habit-cal" role="group" aria-label={`${habit.body}, day by day`}>
        {DAY_LETTERS.map((letter, i) => (
          <span key={`head-${i}`} className="habit-cal-head" aria-hidden="true">
            {letter}
          </span>
        ))}
        {Array.from({ length: weekdayOf(days[0]) - 1 }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {days.map((day) => {
          const done = isDone(day)
          const due = isHabitDue(habit, day)
          const number = Number(day.slice(8))
          // A day it was not for, or that has not come: nothing to tick
          if (day > today || (!due && !done)) {
            return (
              <span key={day} className={`habit-cal-day ${due ? 'ahead' : 'off'}`}>
                {number}
              </span>
            )
          }
          return (
            <button
              key={day}
              type="button"
              className={`habit-cal-day ${done ? 'done' : 'missed'} ${day === today ? 'today' : ''}`}
              aria-pressed={done}
              aria-label={`${formatDayLong(day, today)}: ${done ? 'done' : 'not done'}`}
              onClick={() => setHabitDone(habit, day, !done).catch(showError)}
            >
              {number}
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** The habits of a month, each as a small calendar of the days it was done. */
export default function HabitGrid({ month }: { month: string }) {
  const days = monthDays(month)
  const first = days[0]
  const last = days[days.length - 1]
  const habits = useHabits()
  const checks = useHabitChecks(first, last)
  const [managing, setManaging] = useState(false)

  // Those that were running at some point in the month (one stopped the day
  // it was started never ran at all)
  const shown = (habits ?? []).filter(
    (h) => h.start <= last && (h.end === undefined || (h.end >= first && h.end >= h.start)),
  )

  return (
    <section className="habit-grid-section">
      <div className="card-header">
        <h3>Habits</h3>
        <button type="button" className="btn habit-grid-manage" onClick={() => setManaging(true)}>
          {(habits ?? []).length === 0 ? 'Add a habit' : 'Manage'}
        </button>
      </div>
      {habits !== undefined && shown.length === 0 && (
        <p className="card-empty">
          {habits.length === 0
            ? 'Nothing tracked yet. A habit is something to tick off day after day: exercise, reading, a walk.'
            : 'No habit was running this month.'}
        </p>
      )}
      {checks && shown.length > 0 && (
        <div className="habit-grid">
          {shown.map((habit) => (
            <HabitCard key={habit._id} habit={habit} days={days} checks={checks} />
          ))}
        </div>
      )}
      {managing && <HabitsDialog onClose={() => setManaging(false)} />}
    </section>
  )
}
