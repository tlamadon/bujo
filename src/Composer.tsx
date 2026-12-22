import { useContext, useEffect, useRef, useState } from 'react'
import { dateKind, parseQuickEntry, type BujoStatus } from './db'
import { formatDateValue, formatDayLong } from './format'
import { Close } from './Icons'
import { relativeDayLabel } from './relativeLabel'
import { navigate, routeForDate } from './router'
import { NEW_ENTRY_STATUSES, STATUS_ICONS } from './statusMeta'
import { showError, showToast } from './toast'
import { TodayContext } from './useToday'

export interface NewEntry {
  status: BujoStatus
  body: string
  /** Where it goes: read from the text, or the list's own date */
  date: string
  /** `HH:MM`, when the text gave one (the entry is then an event) */
  time: string | null
}

interface Props {
  placeholder: string
  /** Offer a choice of task / event / note. Without it every entry is a task. */
  withKind?: boolean
  /** Where an entry goes when its text names no date */
  defaultDate: string
  onAdd: (entry: NewEntry) => Promise<unknown>
}

/** A date as said back to the person who typed it: "Tomorrow, Tuesday, December 22" */
function sayDate(date: string, today: string): string {
  if (dateKind(date) !== 'day') return formatDateValue(date)
  const relative = relativeDayLabel(date, today)
  const full = formatDayLong(date, today)
  return /^(Today|Tomorrow)$/.test(relative) ? `${relative}, ${full}` : full
}

/**
 * The "new entry" form at the foot of a list. It sticks to the bottom of the
 * screen so adding never means scrolling past a long day first.
 *
 * A date or a time at the end of the text is read ("call the bank tomorrow",
 * "dentist fri 14:30"), said back under the box while typing, and can be
 * turned down there when it was not meant as one.
 */
export default function Composer({ placeholder, withKind = false, defaultDate, onAdd }: Props) {
  const today = useContext(TodayContext)
  const [body, setBody] = useState('')
  const [status, setStatus] = useState<BujoStatus>('task')
  // "Keep it as text": what looks like a date here is not one
  const [literal, setLiteral] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Ready to type on a computer. Not on touch screens, where focusing would
  // throw the keyboard over the page every time a view opens.
  useEffect(() => {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      inputRef.current?.focus({ preventScroll: true })
    }
  }, [])

  const read = literal ? { body: body.trim(), date: null, time: null } : parseQuickEntry(body, today)
  const understood = read.date !== null || read.time !== null

  const submit = async () => {
    if (!read.body) return
    const date = read.date ?? defaultDate
    try {
      await onAdd({ status: read.time ? 'event' : status, body: read.body, date, time: read.time })
      setBody('')
      setStatus('task')
      setLiteral(false)
      // It went somewhere other than the list in view: say where, with a way there
      if (date !== defaultDate) {
        showToast(`Added to ${sayDate(date, today)}`, { label: 'Show', run: () => navigate(routeForDate(date, today)) })
      }
    } catch (err) {
      showError(err)
    }
  }

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {understood && (
        <p className="composer-read" role="status">
          <span>
            {read.date !== null && sayDate(read.date, today)}
            {read.date !== null && read.time !== null && ' · '}
            {read.time}
            {read.time !== null && ' · event'}
          </span>
          <button
            type="button"
            onClick={() => {
              setLiteral(true)
              inputRef.current?.focus()
            }}
            aria-label="Keep it as text"
            title="Not a date: keep it as text"
          >
            <Close />
          </button>
        </p>
      )}
      <div className="composer-row">
        {withKind && (
          <select value={status} onChange={(e) => setStatus(e.target.value as BujoStatus)} aria-label="Kind of entry">
            {NEW_ENTRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_ICONS[s]} {s}
              </option>
            ))}
          </select>
        )}
        <input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          aria-label={placeholder}
          value={body}
          onChange={(e) => {
            setBody(e.target.value)
            if (!e.target.value) setLiteral(false)
          }}
          enterKeyHint="done"
          autoComplete="off"
          data-composer
        />
        <button type="submit" disabled={!body.trim()}>
          Add
        </button>
      </div>
    </form>
  )
}
