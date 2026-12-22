import { useContext, useRef } from 'react'
import {
  addDays,
  addMonths,
  addWeeks,
  dateKind,
  isClosed,
  isoWeekKey,
  monthKey,
  type BujoEntry,
} from './db'
import EditableEntry from './EditableEntry'
import { rescheduleWithUndo, toggleEntryDone } from './entryActions'
import { KEEPS_NO_HISTORY } from './router'
import { formatDateCompact } from './format'
import { entryClass } from './statusMeta'
import { showError } from './toast'
import { TodayContext } from './useToday'

/** How far a row has to be dragged for the action to be taken on release */
const SWIPE_ACT_PX = 72
/** How far a row follows the finger at most */
const SWIPE_MAX_PX = 140
/** Touches starting this close to a screen edge belong to the system's own back gesture, where it has one */
const EDGE_PX = KEEPS_NO_HISTORY ? 0 : 24

/** Where "later" is for an entry: the next day, week or month after where it is (or after now, if it is behind). */
function postponeTarget(entry: BujoEntry, today: string): { date: string; label: string } {
  const later = (a: string, b: string) => (a > b ? a : b)
  switch (dateKind(entry.date)) {
    case 'day': {
      const date = addDays(later(entry.date, today), 1)
      return { date, label: date === addDays(today, 1) ? 'Tomorrow' : formatDateCompact(date) }
    }
    case 'week': {
      const week = isoWeekKey(today)
      const date = addWeeks(later(entry.date, week), 1)
      return { date, label: date === addWeeks(week, 1) ? 'Next week' : formatDateCompact(date) }
    }
    case 'month': {
      const month = monthKey(today)
      const date = addMonths(later(entry.date, month), 1)
      return { date, label: date === addMonths(month, 1) ? 'Next month' : formatDateCompact(date) }
    }
    default:
      // No date yet: the way forward is onto today
      return { date: today, label: 'Today' }
  }
}

interface Props {
  entry: BujoEntry
  meta?: string
  hideTag?: string
  onOpenDetail?: (entry: BujoEntry) => void
  onTagClick?: (tagName: string) => void
}

/**
 * One entry in a list. On a touch screen the row can be swiped: to the right
 * to mark it done (or reopen it), to the left to put it off to the next day,
 * week or month. The row follows the finger and shows what letting go will
 * do; short of the mark, it springs back and nothing happens.
 */
export default function EntryRow({ entry, ...rest }: Props) {
  const today = useContext(TodayContext)
  const closed = isClosed(entry)
  // Something done is not put off
  const postpone = closed ? null : postponeTarget(entry, today)

  const rowRef = useRef<HTMLLIElement>(null)
  const drag = useRef<{ x: number; y: number; dx: number; active: boolean } | null>(null)

  const show = (dx: number) => {
    const row = rowRef.current
    if (!row) return
    if (dx === 0) {
      row.classList.remove('swiping', 'swipe-armed')
      row.removeAttribute('data-swipe')
      row.style.removeProperty('--swipe')
      row.style.removeProperty('--swipe-size')
      return
    }
    row.classList.add('swiping')
    row.classList.toggle('swipe-armed', Math.abs(dx) >= SWIPE_ACT_PX)
    row.dataset.swipe = dx > 0 ? 'right' : 'left'
    row.style.setProperty('--swipe', `${dx}px`)
    row.style.setProperty('--swipe-size', `${Math.abs(dx)}px`)
  }

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    const target = e.target as HTMLElement
    const nearEdge = t.clientX < EDGE_PX || t.clientX > window.innerWidth - EDGE_PX
    // Not while editing the text in place, and not with two fingers
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    drag.current = e.touches.length === 1 && !nearEdge && !typing ? { x: t.clientX, y: t.clientY, dx: 0, active: false } : null
  }

  const onTouchMove = (e: React.TouchEvent) => {
    const d = drag.current
    if (!d) return
    const t = e.touches[0]
    const dx = t.clientX - d.x
    const dy = t.clientY - d.y
    if (!d.active) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
      // A drag that is mostly up or down is the page scrolling
      const sideways = Math.abs(dx) > Math.abs(dy) * 1.5
      if (!sideways || (dx < 0 && !postpone)) {
        drag.current = null
        return
      }
      d.active = true
    }
    d.dx = Math.max(-SWIPE_MAX_PX, Math.min(SWIPE_MAX_PX, dx))
    if (d.dx < 0 && !postpone) d.dx = 0
    show(d.dx)
  }

  const onTouchEnd = () => {
    const d = drag.current
    drag.current = null
    if (!d?.active) return
    show(0)
    if (d.dx >= SWIPE_ACT_PX) toggleEntryDone(entry)
    else if (d.dx <= -SWIPE_ACT_PX && postpone) rescheduleWithUndo(entry, postpone.date).catch(showError)
  }

  return (
    <li
      ref={rowRef}
      className={`entry swipeable ${entryClass(entry)}`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => {
        drag.current = null
        show(0)
      }}
    >
      <span className="swipe-action swipe-action-right" aria-hidden="true">
        <span>{closed ? 'Reopen' : 'Done'}</span>
      </span>
      {postpone && (
        <span className="swipe-action swipe-action-left" aria-hidden="true">
          <span>{postpone.label}</span>
        </span>
      )}
      <div className="entry-inner">
        <EditableEntry entry={entry} {...rest} />
      </div>
    </li>
  )
}
