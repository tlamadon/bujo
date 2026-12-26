// Habits: what is done again and again, and ticked off day by day.

import { addDays, weekdayOf } from './dates'
import type { HabitDoc } from './types'

export const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7]

/** Whether a habit is for `day`: one of its weekdays, between its first day and its last. */
export function isHabitDue(habit: HabitDoc, day: string): boolean {
  if (day < habit.start || (habit.end !== undefined && day > habit.end)) return false
  return habit.days.includes(weekdayOf(day))
}

/** Whether a habit has been stopped as of `day`. */
export function isHabitEnded(habit: HabitDoc, day: string): boolean {
  return habit.end !== undefined && habit.end < day
}

/**
 * How many of a habit's days in a row it was done, counting back from `asOf`.
 *
 * Only its own days count: a Monday-and-Thursday habit done on both, week
 * after week, is a run that the days between do not break. `asOf` itself
 * adds to the run once it is done, and is not held against it while it is
 * still open — the run of a habit not yet done today is the one that ended
 * yesterday. Looks back no further than `since`, so a run as long as what
 * was looked at may in truth be longer.
 */
export function habitStreak(
  habit: HabitDoc,
  isDone: (day: string) => boolean,
  asOf: string,
  since: string,
): number {
  const first = since > habit.start ? since : habit.start
  let run = 0
  for (let day = asOf; day >= first; day = addDays(day, -1)) {
    if (!isHabitDue(habit, day)) continue
    if (isDone(day)) run++
    else if (day !== asOf) break
  }
  return run
}

const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "Every day", "Weekdays", "Mon, Wed, Fri" */
export function describeHabitDays(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b)
  if (sorted.length === 7) return 'Every day'
  if (sorted.join() === '1,2,3,4,5') return 'Weekdays'
  if (sorted.join() === '6,7') return 'Weekends'
  return sorted.map((d) => SHORT[d - 1]).join(', ')
}
