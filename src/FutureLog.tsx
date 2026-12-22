import { useMemo, useState } from 'react'
import { addEntry, isClosed, UNSCHEDULED, type BujoEntry } from './db'
import BarHeading from './BarHeading'
import ClosedToggle from './ClosedToggle'
import Composer from './Composer'
import EntryRow from './EntryRow'
import { formatMonth } from './format'
import { useMonthScheduledEntries, useUnscheduledEntries } from './hooks'
import { compareEntries, hiddenClosedCount } from './statusMeta'
import { useStableList } from './useStableList'

const entryId = (entry: BujoEntry) => entry._id
const compareByMonth = (a: BujoEntry, b: BujoEntry) => a.date.localeCompare(b.date) || compareEntries(a, b)
const notClosed = (entry: BujoEntry) => !isClosed(entry)

interface Props {
  onOpenDetail?: (entry: BujoEntry) => void
  onTagClick?: (tagName: string) => void
}

export default function FutureLog({ onOpenDetail, onTagClick }: Props) {
  // What is completed or dropped is left out unless asked for. Something
  // ticked off while the list is on screen stays where it is until then.
  const [showClosed, setShowClosed] = useState(false)
  const include = showClosed ? undefined : notClosed

  const allUnscheduled = useUnscheduledEntries()
  const entries = useStableList(allUnscheduled, {
    id: entryId,
    compare: compareEntries,
    include,
    resetKey: `unscheduled:${showClosed}`,
  })

  // Entries scheduled for a month rather than a day, grouped by month
  const allMonthEntries = useMonthScheduledEntries()
  const monthEntries = useStableList(allMonthEntries, {
    id: entryId,
    compare: compareByMonth,
    include,
    resetKey: `months:${showClosed}`,
  })
  const hidden = hiddenClosedCount(allUnscheduled, entries) + hiddenClosedCount(allMonthEntries, monthEntries)
  const byMonth = useMemo(() => {
    const groups = new Map<string, BujoEntry[]>()
    for (const entry of monthEntries ?? []) {
      groups.set(entry.date, [...(groups.get(entry.date) ?? []), entry])
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [monthEntries])

  const renderList = (list: BujoEntry[]) => (
    <ul className="entry-list">
      {list.map((entry) => (
        <EntryRow key={entry._id} entry={entry} onOpenDetail={onOpenDetail} onTagClick={onTagClick} />
      ))}
    </ul>
  )

  return (
    <div className="future-log">
      <BarHeading>
        <h2 className="view-title">Future</h2>
      </BarHeading>
      <p className="view-intro">Not on a day yet. Open an entry's details to schedule it.</p>

      <section className="future-group">
        <h3>Someday</h3>
        {entries === undefined ? (
          <p className="loading">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="empty">{hidden > 0 ? 'Nothing open.' : 'Nothing unscheduled.'}</p>
        ) : (
          renderList(entries)
        )}
      </section>

      {byMonth.map(([month, list]) => (
        <section key={month} className="future-group">
          <h3>{formatMonth(month)}</h3>
          {renderList(list)}
        </section>
      ))}

      <ClosedToggle hidden={hidden} showing={showClosed} onToggle={() => setShowClosed(!showClosed)} />

      <Composer
        placeholder="New unscheduled entry…"
        withKind
        defaultDate={UNSCHEDULED}
        onAdd={({ status, body, date, time }) => addEntry(date, status, body, time ? { time } : {})}
      />
    </div>
  )
}
