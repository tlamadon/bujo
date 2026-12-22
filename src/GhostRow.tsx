import { useContext } from 'react'
import { stripTags, type DisplayEntry } from './db'
import { formatDateCompact } from './format'
import { navigate, routeForDate } from './router'
import { TodayContext } from './useToday'

/** An entry that was on this day and has been moved: a ">" and where it went, leading there. */
export default function GhostRow({ display }: { display: DisplayEntry }) {
  const today = useContext(TodayContext)
  const { entry } = display
  return (
    <li className="entry status-scheduled ghost-entry">
      <button
        type="button"
        className="ghost-link"
        onClick={() => navigate(routeForDate(entry.date, today))}
        title="Rescheduled — go to where it is now"
      >
        <span className="ghost-signifier" aria-hidden="true">
          &gt;
        </span>
        <span className="ghost-body">{stripTags(entry.body) || entry.body}</span>
        <span className="ghost-label">→ {formatDateCompact(entry.date)}</span>
      </button>
    </li>
  )
}
