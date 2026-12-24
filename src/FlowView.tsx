import { useMemo, useState, type ReactNode } from 'react'
import { addEntry, isoWeekKey, monthKey, stripTags, type BujoEntry } from './db'
import BarHeading from './BarHeading'
import Composer from './Composer'
import EntryRow from './EntryRow'
import { buildFlow, monthEntries, tally, weekEntries, type FlowDay, type FlowMonth, type FlowWeek } from './flow'
import { formatDayLong, formatDayShort, formatMonth, formatWeekRangeShort, formatWeekday } from './format'
import GhostRow from './GhostRow'
import HabitStrip from './HabitStrip'
import { useAllEntries, useEntriesForDate, useOverdueCount } from './hooks'
import { Plus } from './Icons'
import QuickAdd from './QuickAdd'
import { relativeDayLabel, relativeWeekLabel } from './relativeLabel'
import { routeHash } from './router'
import { compareDisplayEntries, compareEntries, displayEntryKey, entryClass, entryIcon } from './statusMeta'
import { useStableList } from './useStableList'

/** How many entries a card says in a line each before it only counts them */
const MAX_LINES = 4

const entryId = (entry: BujoEntry) => entry._id

/** What is open on the page besides today: one card, in at most one week, in at most one month */
interface Focus {
  card: string | null
  week: string | null
  month: string | null
  toggleCard: (id: string) => void
  toggleWeek: (week: string) => void
  toggleMonth: (month: string) => void
}

interface RowProps {
  onOpenDetail?: (entry: BujoEntry) => void
  onTagClick?: (tagName: string) => void
}

/** "3 open · 1 event", or a dash for nothing */
function TallyText({ entries }: { entries: BujoEntry[] }) {
  const { open, events, total } = tally(entries)
  const parts = [
    open > 0 && `${open} open`,
    events > 0 && `${events} ${events === 1 ? 'event' : 'events'}`,
    open === 0 && events === 0 && total > 0 && `${total} logged`,
  ].filter(Boolean)
  return <span className="flow-tally">{parts.length > 0 ? parts.join(' · ') : '—'}</span>
}

/** The entries of a card that is closed: a line each, the first few */
function Lines({ entries, onClick }: { entries: BujoEntry[]; onClick: () => void }) {
  // The header above is the button; this only makes the rest of the card take the tap too
  return (
    <div className="flow-lines" onClick={onClick}>
      {entries.slice(0, MAX_LINES).map((entry) => (
        <span key={entry._id} className={`flow-line ${entryClass(entry)}`}>
          <span className="flow-line-icon">{entryIcon(entry)}</span>
          {entry.time && <span className="flow-line-time">{entry.time}</span>}
          {stripTags(entry.body) || entry.body}
        </span>
      ))}
      {entries.length > MAX_LINES && (
        <span className="flow-line flow-line-more">+{entries.length - MAX_LINES} more</span>
      )}
    </div>
  )
}

/** The entries of a card that is open: the rows themselves, as in any other list */
function OpenList({ id, entries, onOpenDetail, onTagClick }: { id: string; entries: BujoEntry[] } & RowProps) {
  const list = useStableList(entries, { id: entryId, compare: compareEntries, resetKey: id })
  if (!list || list.length === 0) return <div className="card-empty">Nothing yet.</div>
  return (
    <ul className="entry-list compact">
      {list.map((entry) => (
        <EntryRow key={entry._id} entry={entry} onOpenDetail={onOpenDetail} onTagClick={onTagClick} />
      ))}
    </ul>
  )
}

interface CardProps extends RowProps {
  /** The date its entries are on: a day, or a week or month as a whole */
  date: string
  title: ReactNode
  entries: BujoEntry[]
  focus: Focus
}

/**
 * A day (or what is for a week or a month as a whole), condensed: its first
 * entries in a line each. Tapped, it opens into the full list, where entries
 * can be ticked, edited and added; the card that was open closes.
 */
function Card({ date, title, entries, focus, onOpenDetail, onTagClick }: CardProps) {
  const open = focus.card === date
  const [adding, setAdding] = useState(false)

  return (
    <section className={`flow-card ${open ? 'open' : ''} ${entries.length === 0 ? 'empty' : ''}`}>
      <div className="flow-card-head">
        <button type="button" className="flow-toggle" aria-expanded={open} onClick={() => focus.toggleCard(date)}>
          <span className="flow-title">{title}</span>
          {!open && entries.length === 0 && <span className="flow-tally">—</span>}
        </button>
        {open && (
          <button
            type="button"
            className="add-btn"
            onClick={() => setAdding(!adding)}
            aria-label="Add task"
            aria-expanded={adding}
            title="Add task"
          >
            <span className="add-btn-box">
              <Plus />
            </span>
          </button>
        )}
      </div>
      {open && adding && (
        <QuickAdd placeholder="New task…" onAdd={(body) => addEntry(date, 'task', body)} onDone={() => setAdding(false)} />
      )}
      {open ? (
        <OpenList id={date} entries={entries} onOpenDetail={onOpenDetail} onTagClick={onTagClick} />
      ) : (
        entries.length > 0 && <Lines entries={entries} onClick={() => focus.toggleCard(date)} />
      )}
    </section>
  )
}

function DayCard({ day, today, ...rest }: { day: FlowDay; today: string; focus: Focus } & RowProps) {
  const relative = relativeDayLabel(day.date, today)
  return (
    <Card
      date={day.date}
      title={
        <>
          <strong>{formatWeekday(day.date)}</strong> <span className="flow-sub">{formatDayShort(day.date)}</span>
          {relative === 'Tomorrow' && <span className="flow-sub"> · Tomorrow</span>}
        </>
      }
      entries={day.entries}
      {...rest}
    />
  )
}

/** A week in seven marks: which of its days have something open, and how much */
function WeekStrip({ week }: { week: FlowWeek }) {
  return (
    <span className="flow-strip" aria-hidden="true">
      {week.days.map((day) => {
        const { open, events } = tally(day.entries)
        return <span key={day.date} className={`l${Math.min(2, open + events)}`} />
      })}
    </span>
  )
}

/**
 * A week still to come, summarized: its dates, a mark per day, a count.
 * Tapped, it opens into its days, each condensed as the days of this week are.
 */
function WeekRow({ week, today, focus, ...rest }: { week: FlowWeek; today: string; focus: Focus } & RowProps) {
  const open = focus.week === week.week
  const relative = relativeWeekLabel(week.week, today)
  return (
    <section className={`flow-week ${open ? 'open' : ''}`}>
      <button type="button" className="flow-row" aria-expanded={open} onClick={() => focus.toggleWeek(week.week)}>
        <span className="flow-title">
          <strong>{formatWeekRangeShort(week.week, today)}</strong>{' '}
          <span className="flow-sub">{relative === 'Next week' ? relative : week.week.slice(5)}</span>
        </span>
        {!open && <WeekStrip week={week} />}
        {!open && <TallyText entries={weekEntries(week)} />}
      </button>
      {open && (
        <div className="flow-inside">
          <Card date={week.week} title={<strong>For the week</strong>} entries={week.own} focus={focus} {...rest} />
          {week.days.map((day) => (
            <DayCard key={day.date} day={day} today={today} focus={focus} {...rest} />
          ))}
        </div>
      )}
    </section>
  )
}

/** A month still to come, in a line: its name and a count. Tapped, it opens into its weeks. */
function MonthRow({ month, today, focus, ...rest }: { month: FlowMonth; today: string; focus: Focus } & RowProps) {
  const open = focus.month === month.month
  return (
    <section className={`flow-month ${open ? 'open' : ''}`}>
      <button type="button" className="flow-row" aria-expanded={open} onClick={() => focus.toggleMonth(month.month)}>
        <span className="flow-title">
          <strong>{formatMonth(month.month)}</strong>
        </span>
        {!open && <TallyText entries={monthEntries(month)} />}
      </button>
      {open && (
        <div className="flow-inside">
          <Card date={month.month} title={<strong>For the month</strong>} entries={month.own} focus={focus} {...rest} />
          {month.weeks.map((week) => (
            <WeekRow key={week.week} week={week} today={today} focus={focus} {...rest} />
          ))}
        </div>
      )}
    </section>
  )
}

/** Today, in full: what the daily log shows for it */
function Today({ today, onOpenDetail, onTagClick }: { today: string } & RowProps) {
  const entries = useStableList(useEntriesForDate(today), {
    id: displayEntryKey,
    compare: compareDisplayEntries,
    resetKey: today,
  })
  return (
    <ul className="entry-list">
      {entries === undefined ? (
        <li className="loading">Loading…</li>
      ) : entries.length === 0 ? (
        <li className="empty">Nothing logged for today yet.</li>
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
  )
}

interface Props extends RowProps {
  today: string
}

/**
 * One page from today on, with less detail the further away things are:
 * today in full, the rest of the week a card per day, the rest of the month
 * a line per week, the months after a line each (see flow.ts for what goes
 * where). Anything condensed opens where it is when tapped — a month into
 * its weeks, a week into its days, a day into its entries — and what was
 * open at that level closes, so the page stays one long glance.
 */
export default function FlowView({ today, onOpenDetail, onTagClick }: Props) {
  const all = useAllEntries()
  const flow = useMemo(() => (all ? buildFlow(all, today) : undefined), [all, today])
  const overdue = useOverdueCount(today)

  const [open, setOpen] = useState<{ card: string | null; week: string | null; month: string | null }>({
    card: null,
    week: null,
    month: null,
  })
  const focus: Focus = {
    ...open,
    toggleCard: (id) => setOpen({ ...open, card: open.card === id ? null : id }),
    // Opening or closing a level closes what was open inside it
    toggleWeek: (week) => setOpen({ ...open, week: open.week === week ? null : week, card: null }),
    toggleMonth: (month) => setOpen({ month: open.month === month ? null : month, week: null, card: null }),
  }
  const rows = { today, focus, onOpenDetail, onTagClick }

  return (
    <div className="flow">
      <BarHeading>
        <h2 className="view-title">{formatDayLong(today, today)}</h2>
      </BarHeading>

      {overdue > 0 && (
        <div className="migrate-banner">
          <span>
            {overdue} open {overdue === 1 ? 'task' : 'tasks'} left behind
          </span>
          <a href={routeHash({ view: 'catchup' })} title="Decide each one: when to do it, or that it is done or dropped">
            Catch up
          </a>
        </div>
      )}

      <HabitStrip date={today} />
      <Today today={today} onOpenDetail={onOpenDetail} onTagClick={onTagClick} />

      {flow && (
        <>
          <h3 className="flow-label">
            This week <span>{isoWeekKey(today).slice(5)}</span>
          </h3>
          <div className="flow-stack">
            <Card
              date={flow.week.week}
              title={<strong>For the week</strong>}
              entries={flow.week.own}
              focus={focus}
              onOpenDetail={onOpenDetail}
              onTagClick={onTagClick}
            />
            {flow.week.days.map((day) => (
              <DayCard key={day.date} day={day} {...rows} />
            ))}
          </div>

          <h3 className="flow-label">
            This month <span>{formatMonth(monthKey(today))}</span>
          </h3>
          <div className="flow-stack">
            <Card
              date={flow.month.month}
              title={<strong>For the month</strong>}
              entries={flow.month.own}
              focus={focus}
              onOpenDetail={onOpenDetail}
              onTagClick={onTagClick}
            />
            {flow.month.weeks.map((week) => (
              <WeekRow key={week.week} week={week} {...rows} />
            ))}
          </div>

          <h3 className="flow-label">Later</h3>
          <div className="flow-stack">
            {flow.later.map((month) => (
              <MonthRow key={month.month} month={month} {...rows} />
            ))}
            <section className="flow-month">
              <a className="flow-row" href={routeHash({ view: 'future' })}>
                <span className="flow-title">
                  <strong>Someday</strong>
                </span>
                <span className="flow-tally">{flow.someday > 0 ? `${flow.someday} open` : '—'}</span>
              </a>
            </section>
          </div>
        </>
      )}

      <Composer
        placeholder="New entry…"
        withKind
        defaultDate={today}
        onAdd={({ status, body, date, time }) => addEntry(date, status, body, time ? { time } : {})}
      />
    </div>
  )
}
