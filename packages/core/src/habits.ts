// Habits: what is done again and again, and ticked off day by day.

import { weekdayOf } from './dates'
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

const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "Every day", "Weekdays", "Mon, Wed, Fri" */
export function describeHabitDays(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b)
  if (sorted.length === 7) return 'Every day'
  if (sorted.join() === '1,2,3,4,5') return 'Weekdays'
  if (sorted.join() === '6,7') return 'Weekends'
  return sorted.map((d) => SHORT[d - 1]).join(', ')
}
