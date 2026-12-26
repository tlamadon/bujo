import { useContext, useState, type ReactNode } from 'react'
import { isClosed, stripTags, type BujoEntry } from '../db'
import { FamiliesContext } from '../families'
import { formatDateCompact } from '../format'
import { compareEntries } from '../statusMeta'
import Icon from './Icon'
import { entryKind } from './model'

export interface EntryActions {
  onToggle: (entry: BujoEntry) => Promise<void>
  onOpen: (entry: BujoEntry) => void
  onTag: (tag: string) => void
}

function Row({ entry, showDate, onToggle, onOpen, onTag }: EntryActions & { entry: BujoEntry; showDate?: boolean }) {
  const [busy, setBusy] = useState(false)
  const families = useContext(FamiliesContext)
  const progress = families.progressOf(entry)
  const parent = families.parentOf(entry)
  const kind = entryKind(entry)
  const closed = isClosed(entry)
  const text = stripTags(entry.body) || entry.body
  const toggle = async () => {
    if (busy) return
    setBusy(true)
    try { await onToggle(entry) } finally { setBusy(false) }
  }
  return (
    <li className={`mp-entry mp-entry-${kind}${closed ? ' is-done' : ''}`}>
      {kind === 'task' ? (
        <button className="mp-check" disabled={busy} onClick={toggle} aria-label={`${closed ? 'Reopen' : 'Complete'} ${text}`} aria-pressed={closed}>
          <span>{closed && <Icon name="check" size={13} />}</span>
        </button>
      ) : <span className="mp-entry-symbol" aria-label={kind}>{kind === 'note' ? '–' : '○'}</span>}
      <div className="journal-entry-main">
        <button className="mp-entry-body" onClick={() => onOpen(entry)} aria-label={`Edit ${text}`}>
          {kind === 'event' && <span className="mp-event-time">{entry.time || 'ALL DAY'}<span>EVENT</span></span>}
          <span className="mp-entry-text">{text}</span>
          {showDate && <small className="journal-entry-date">{formatDateCompact(entry.date)}</small>}
          {entry.status === 'dropped' && <small className="journal-entry-date">Dropped</small>}
        </button>
        {(!closed && !!entry.tags?.length || progress || parent) && (
          <div className="journal-entry-meta">
            {!closed && entry.tags?.map(tag => <button key={tag} className="mp-tag" onClick={() => onTag(tag)}>#{tag}</button>)}
            {progress && <button className="journal-family" onClick={() => onOpen(entry)} aria-label={`${progress.done} of ${progress.total} subtasks complete`}>↳ {progress.done}/{progress.total}</button>}
            {parent && <button className="journal-family" onClick={() => onOpen(parent)}>↳ {stripTags(parent.body)}</button>}
          </div>
        )}
      </div>
      {entry.priority && !closed && <span className="mp-priority" title="Priority" aria-label="Priority"><Icon name="star" size={15} /></span>}
    </li>
  )
}

export default function EntryList({ entries, showDate, empty = 'A little room for something new.', ...actions }: EntryActions & {
  entries: BujoEntry[]
  showDate?: boolean
  empty?: string
}) {
  if (!entries.length) return <div className="mp-empty"><Icon name="pen" size={24} /><p>{empty}</p><span>Add a task, a thought, or a plan.</span></div>
  return <ul className="mp-entries">{entries.toSorted(compareEntries).map(entry => <Row key={entry._id} entry={entry} showDate={showDate} {...actions} />)}</ul>
}

export function EntrySection({ entries, after, ...props }: EntryActions & {
  entries: BujoEntry[]; showDate?: boolean; empty?: string
  /** More open rows, of another kind, that belong before what is done: with them, an empty list says nothing */
  after?: ReactNode
}) {
  const open = entries.filter(entry => !isClosed(entry))
  const closed = entries.filter(isClosed)
  return <>
    {(open.length > 0 || !after) && <EntryList entries={open} {...props} />}
    {after}
    {closed.length > 0 && <details className="mp-completed journal-completed">
      <summary><Icon name="check" size={15} />{closed.length} completed or dropped<Icon name="down" size={14} /></summary>
      <EntryList entries={closed} {...props} />
    </details>}
  </>
}
