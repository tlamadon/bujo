import { addDays, addEntry, type BujoEntry } from './db'
import Composer from './Composer'
import EntryRow from './EntryRow'
import { formatDayLong, formatDayMedium } from './format'
import GhostRow from './GhostRow'
import HabitStrip from './HabitStrip'
import { useEntriesForDate, useOverdueCount } from './hooks'
import PeriodHeader from './PeriodHeader'
import { relativeDayLabel } from './relativeLabel'
import { dayRoute, navigate, routeHash } from './router'
import { compareDisplayEntries, displayEntryKey } from './statusMeta'
import { useStableList } from './useStableList'

interface Props {
  date: string
  today: string
  onOpenDetail?: (entry: BujoEntry) => void
  onTagClick?: (tagName: string) => void
}

export default function DailyLog({ date, today, onOpenDetail, onTagClick }: Props) {
  const rawEntries = useEntriesForDate(date)
  const entries = useStableList(rawEntries, {
    id: displayEntryKey,
    compare: compareDisplayEntries,
    resetKey: date,
  })
  const overdue = useOverdueCount(today)

  const goTo = (day: string) => navigate(dayRoute(day, today), { replace: true })

  return (
    <div className="daily-log">
      <PeriodHeader
        title={formatDayLong(date, today)}
        titleShort={formatDayMedium(date, today)}
        relative={relativeDayLabel(date, today)}
        unit="day"
        isCurrent={date === today}
        pickerValue={date}
        onPrev={() => goTo(addDays(date, -1))}
        onNext={() => goTo(addDays(date, 1))}
        onCurrent={() => goTo(today)}
        onPick={(day) => goTo(day)}
      />

      {/* Left behind: only where it applies, and only when there is something to decide */}
      {date === today && overdue > 0 && (
        <div className="migrate-banner">
          <span>
            {overdue} open {overdue === 1 ? 'task' : 'tasks'} left behind
          </span>
          <a href={routeHash({ view: 'catchup' })} title="Decide each one: when to do it, or that it is done or dropped">
            Catch up
          </a>
        </div>
      )}

      <HabitStrip date={date} />

      <ul className="entry-list">
        {entries === undefined ? (
          <li className="loading">Loading…</li>
        ) : entries.length === 0 ? (
          <li className="empty">Nothing logged for this day yet.</li>
        ) : (
          entries.map((de) =>
            de.isGhost ? (
              <GhostRow key={displayEntryKey(de)} display={de} />
            ) : (
              <EntryRow key={displayEntryKey(de)} entry={de.entry} onOpenDetail={onOpenDetail} onTagClick={onTagClick} />
            ),
          )
        )}
      </ul>

      <Composer
        placeholder="New entry…"
        withKind
        defaultDate={date}
        onAdd={({ status, body, date: when, time }) => addEntry(when, status, body, time ? { time } : {})}
      />
    </div>
  )
}
