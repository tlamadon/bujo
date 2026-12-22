// Reading a date and a time out of what was typed for a new entry:
// "call the bank tomorrow", "dentist fri 14:30", "renew passport next month".
//
// Only the END of the text is read (before any trailing #tags), and only
// phrases that are unmistakably a date or a time there. Whatever is read is
// taken out of the text; the caller shows what was understood, so that a
// misreading ("enjoy the sun") can be seen and turned down before it is saved.

import { addDays, addMonths, addWeeks, dateKind, isDayDate, isoWeekKey, monthKey, weekStart, weekdayOf } from './dates'
import { UNSCHEDULED } from './types'

export interface QuickEntry {
  /** The text without what was read as a date or a time */
  body: string
  /** A day, a week, a month or UNSCHEDULED; null when the text names none */
  date: string | null
  /** `HH:MM` (24h); null when the text names none */
  time: string | null
}

const WEEKDAYS: Record<string, number> = {
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
  sun: 7, sunday: 7,
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The next such weekday, strictly after `today`. */
function nextWeekday(weekday: number, today: string): string {
  const ahead = (weekday - weekdayOf(today) + 7) % 7
  return addDays(today, ahead === 0 ? 7 : ahead)
}

/** "dec 24": this year's, or next year's once it has passed. */
function monthDay(month: number, day: number, today: string): string | null {
  const year = Number(today.slice(0, 4))
  for (const y of [year, year + 1]) {
    const date = `${y}-${pad(month)}-${pad(day)}`
    if (isDayDate(date) && date >= today) return date
  }
  return null
}

/** A whole phrase (one to three lowercase words) as a date, or null. */
function readDate(words: string[], today: string): string | null {
  const [a, b, c] = words
  if (words.length === 1) {
    if (a === 'today') return today
    if (a === 'tomorrow' || a === 'tmr') return addDays(today, 1)
    if (a === 'someday') return UNSCHEDULED
    if (WEEKDAYS[a]) return nextWeekday(WEEKDAYS[a], today)
    const offset = /^\+(\d{1,3})([dw])$/.exec(a)
    if (offset) return addDays(today, Number(offset[1]) * (offset[2] === 'w' ? 7 : 1))
    // 2026-12-24, 2027-02, 2026-W52
    const iso = a.toUpperCase()
    const kind = /^\d{4}-/.test(iso) ? dateKind(iso) : null
    return kind === 'day' || kind === 'month' || kind === 'week' ? iso : null
  }
  if (words.length === 2) {
    if (b === 'week' && a === 'this') return isoWeekKey(today)
    if (b === 'week' && a === 'next') return addWeeks(isoWeekKey(today), 1)
    if (b === 'month' && a === 'this') return monthKey(today)
    if (b === 'month' && a === 'next') return addMonths(monthKey(today), 1)
    // "next fri": that day of next week
    if (a === 'next' && WEEKDAYS[b]) {
      return addDays(weekStart(addWeeks(isoWeekKey(today), 1)), WEEKDAYS[b] - 1)
    }
    // "dec 24", "24 dec", "24th december"
    const dayOf = (word: string) => {
      const m = /^(\d{1,2})(?:st|nd|rd|th)?$/.exec(word)
      return m ? Number(m[1]) : null
    }
    if (MONTHS[a] && dayOf(b) !== null) return monthDay(MONTHS[a], dayOf(b)!, today)
    if (MONTHS[b] && dayOf(a) !== null) return monthDay(MONTHS[b], dayOf(a)!, today)
    return null
  }
  // "in 3 days", "in 2 weeks", "in 1 month"
  if (a === 'in' && /^\d{1,3}$/.test(b)) {
    const n = Number(b)
    if (/^days?$/.test(c)) return addDays(today, n)
    if (/^weeks?$/.test(c)) return addDays(today, n * 7)
    if (/^months?$/.test(c)) return addMonths(monthKey(today), n)
  }
  return null
}

/** A whole phrase (one or two lowercase words) as a time of day, or null. */
function readTime(words: string[]): string | null {
  const text = words.join('')
  // 14:30, 9:05
  let m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text)
  if (m) return `${pad(Number(m[1]))}:${m[2]}`
  // 14h, 14h30
  m = /^([01]?\d|2[0-3])h([0-5]\d)?$/.exec(text)
  if (m) return `${pad(Number(m[1]))}:${m[2] ?? '00'}`
  // 2pm, 2:30pm, "2 pm"
  m = /^(1[0-2]|0?[1-9])(?::([0-5]\d))?(am|pm)$/.exec(text)
  if (m) {
    const hour = (Number(m[1]) % 12) + (m[3] === 'pm' ? 12 : 0)
    return `${pad(hour)}:${m[2] ?? '00'}`
  }
  return null
}

const TAG = /^#[a-zA-Z0-9_-]+$/

/**
 * Take a trailing phrase off `words` if `read` makes something of it, along
 * with a small word leading up to it ("on fri", "at 2pm").
 */
function peel<T>(words: string[], maxLength: number, lead: string[], read: (phrase: string[]) => T | null): T | null {
  for (let n = Math.min(maxLength, words.length - 1); n >= 1; n--) {
    const value = read(words.slice(-n).map((w) => w.toLowerCase()))
    if (value === null) continue
    words.splice(-n, n)
    if (words.length > 1 && lead.includes(words[words.length - 1].toLowerCase())) words.pop()
    return value
  }
  return null
}

/** Read a date and a time off the end of the text typed for a new entry. */
export function parseQuickEntry(text: string, today: string): QuickEntry {
  const untouched: QuickEntry = { body: text.trim(), date: null, time: null }
  const words = untouched.body.split(/\s+/).filter(Boolean)

  // #tags usually come last: read what is in front of them
  const tags: string[] = []
  while (words.length > 0 && TAG.test(words[words.length - 1])) tags.unshift(words.pop()!)

  // A date and a time, in either order
  let date: string | null = null
  let time: string | null = null
  for (let pass = 0; pass < 2; pass++) {
    if (time === null) time = peel(words, 2, ['at', '@'], readTime)
    if (date === null) date = peel(words, 3, ['on', 'by'], (phrase) => readDate(phrase, today))
  }
  if (date === null && time === null) return untouched

  // Something has to be left to be the entry
  if (words.length === 0) return untouched
  return { body: [...words, ...tags].join(' '), date, time }
}
