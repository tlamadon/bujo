import { useContext, useState } from 'react'
import { isHabitDue, setHabitDone } from './db'
import HabitsDialog from './HabitsDialog'
import { habitCheckKey, useHabitChecks, useHabits } from './hooks'
import { More } from './Icons'
import { showError } from './toast'
import { TodayContext } from './useToday'

/**
 * The habits that are for a given day, each to be ticked off for that day.
 * Nothing is shown on a day with none.
 */
export default function HabitStrip({ date }: { date: string }) {
  const today = useContext(TodayContext)
  const habits = useHabits()
  const checks = useHabitChecks(date, date)
  const [managing, setManaging] = useState(false)

  const due = (habits ?? []).filter((h) => isHabitDue(h, date))
  if (due.length === 0 || !checks) return null
  // What has not happened yet cannot have been done
  const ahead = date > today

  return (
    <section className="habit-strip" aria-label="Habits">
      {due.map((habit) => {
        const done = checks.has(habitCheckKey(habit, date))
        return (
          <button
            key={habit._id}
            type="button"
            className="habit-pill"
            aria-pressed={done}
            disabled={ahead}
            onClick={() => setHabitDone(habit, date, !done).catch(showError)}
          >
            <span className="habit-pill-box" aria-hidden="true">
              {done ? '✕' : ''}
            </span>
            {habit.body}
          </button>
        )
      })}
      <button
        type="button"
        className="habit-manage"
        onClick={() => setManaging(true)}
        aria-label="Manage habits"
        title="Manage habits"
      >
        <More />
      </button>
      {managing && <HabitsDialog onClose={() => setManaging(false)} />}
    </section>
  )
}
