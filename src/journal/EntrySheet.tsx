import { useRef, useState, type FormEvent } from 'react'
import {
  UNSCHEDULED, dateKind, isClosed, isoWeekKey, monthKey, parseQuickEntry, stripTags, weekdayOf,
  type BujoEntry, type TagDoc,
} from '../db'
import { formatDateValue } from '../format'
import Icon from './Icon'
import Sheet from './Sheet'
import { bodyWithCollections, entryKind, quickDates, repeatDays, type EntryDraft, type EntryKind, type Repeat } from './model'

interface Props {
  entry?: BujoEntry
  today: string
  defaultDate: string
  defaultTag?: string
  tags: TagDoc[]
  onSave: (draft: EntryDraft, entry?: BujoEntry) => Promise<void>
  onClose: () => void
  onAdvanced: (entry: BujoEntry) => void
  onMove: (entry: BujoEntry, date: string) => Promise<void>
  onToggle: (entry: BujoEntry) => Promise<void>
  onDelete: (entry: BujoEntry) => Promise<void>
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const kinds: { id: EntryKind; label: string; symbol: string }[] = [
  { id: 'task', label: 'Task', symbol: '•' },
  { id: 'event', label: 'Event', symbol: '○' },
  { id: 'note', label: 'Note', symbol: '–' },
]

export default function EntrySheet({ entry, today, defaultDate, defaultTag, tags, onSave, onClose, onAdvanced, onMove, onToggle, onDelete }: Props) {
  const [kind, setKind] = useState<EntryKind>(entry ? entryKind(entry) : 'task')
  const [text, setText] = useState(entry ? stripTags(entry.body) : '')
  const [date, setDate] = useState(entry?.date ?? defaultDate)
  const [time, setTime] = useState(entry?.time ?? '')
  const [collections, setCollections] = useState((entry?.tags ?? (defaultTag ? [defaultTag] : [])).map(tag => `#${tag}`).join(' '))
  const [priority, setPriority] = useState(!!entry?.priority)
  const [literal, setLiteral] = useState(!!entry)
  const [repeat, setRepeat] = useState<Repeat>('none')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  const parsed = literal ? { body: text.trim(), date: null, time: null } : parseQuickEntry(text, today)
  const understood = parsed.date !== null || parsed.time !== null
  const resolvedDate = parsed.date ?? date
  const resolvedKind = parsed.time ? 'event' : kind
  const grain = dateKind(date) ?? 'day'
  // Only a new task on a day can be made to repeat: it is then kept as a recurring task, ticked day by day.
  const canRepeat = !entry && resolvedKind === 'task' && dateKind(resolvedDate) === 'day'
  const repeats = canRepeat ? repeatDays(repeat, resolvedDate) : undefined
  const run = async (action: () => Promise<void>) => {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try { await action() } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Please try again.')
    } finally { saving.current = false; setBusy(false) }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    // A recurring task has no collections or priority of its own: only its words and its days.
    const body = repeats ? parsed.body.trim() : bodyWithCollections(parsed.body, collections)
    if (!body) return
    run(() => onSave({ body, date: resolvedDate, kind: resolvedKind, time: parsed.time ?? time, priority, ...(repeats ? { repeat: repeats } : {}) }, entry))
  }
  const pickDate = (value: string) => { setDate(value); setLiteral(true) }

  return <Sheet title={entry ? 'A moment for the details.' : 'A little less on your mind.'} onClose={() => { if (!busy) onClose() }}>
    <form className="mp-entry-form" onSubmit={submit}>
      <fieldset disabled={busy} className="journal-form-fieldset">
        <div className="mp-kind-picker" aria-label="Entry type">
          {kinds.map(k => <button type="button" key={k.id} aria-pressed={resolvedKind === k.id} onClick={() => { setKind(k.id); setLiteral(true) }}><span>{k.symbol}</span>{k.label}</button>)}
        </div>
        <label className="mp-sr-only" htmlFor="journal-entry-text">Entry text</label>
        <textarea id="journal-entry-text" data-autofocus={!entry || undefined} placeholder="What’s on your mind?" value={text} onChange={e => setText(e.target.value)} rows={3} />
        {understood && <p className="journal-understood" role="status"><span>{formatDateValue(resolvedDate)}{parsed.time && ` · ${parsed.time} · event`}</span><button type="button" onClick={() => setLiteral(true)}>Keep as text</button></p>}
        <div className="mp-form-fields">
          <label><span><Icon name="calendar" size={17} />When</span>
            <select aria-label="Schedule" value={grain} onChange={e => pickDate(e.target.value === 'unscheduled' ? UNSCHEDULED : e.target.value === 'week' ? isoWeekKey(today) : e.target.value === 'month' ? monthKey(today) : today)}>
              <option value="day">On a day</option><option value="week">During a week</option><option value="month">During a month</option><option value="unscheduled">Someday</option>
            </select>
            {grain !== 'unscheduled' && <input aria-label="Entry date" type={grain === 'day' ? 'date' : grain} value={date} required onChange={e => pickDate(e.target.value)} />}
          </label>
          {resolvedKind === 'event' && <label><span><Icon name="clock" size={17} />Time</span><input aria-label="Event time" type="time" value={parsed.time ?? time} disabled={!!entry && isClosed(entry)} onChange={e => { setTime(e.target.value); setLiteral(true) }} /></label>}
          {canRepeat && <label><span><Icon name="repeat" size={17} />Repeat</span>
            <select aria-label="Repeat" value={repeat} onChange={e => setRepeat(e.target.value as Repeat)}>
              <option value="none">Does not repeat</option><option value="daily">Every day</option><option value="weekdays">Weekdays</option><option value="weekends">Weekends</option>
              <option value="weekly">Every {WEEKDAYS[weekdayOf(resolvedDate) - 1]}</option>
            </select>
          </label>}
          {!repeats && <label><span><Icon name="tag" size={17} />Collections</span><input aria-label="Collections" placeholder="#work #personal" value={collections} list="journal-tags" onChange={e => setCollections(e.target.value)} /></label>}
          <datalist id="journal-tags">{tags.map(tag => <option key={tag.name} value={`#${tag.name}`} />)}</datalist>
          {!repeats && <label className="mp-priority-field"><span><Icon name="star" size={17} />Make it a priority</span><input type="checkbox" checked={priority} onChange={e => setPriority(e.target.checked)} /></label>}
        </div>
        {error && <p className="journal-form-error" role="alert">{error}</p>}
        <button className="mp-primary" type="submit" disabled={!bodyWithCollections(parsed.body, collections) || busy}>{busy ? 'Saving…' : entry ? 'Save changes' : 'Add to journal'}<Icon name="arrow" size={18} /></button>
      </fieldset>
    </form>
    {entry && <fieldset className="journal-form-fieldset" disabled={busy}>
      <div className="mp-detail-actions">
        <button onClick={() => run(() => onToggle(entry))}><Icon name="check" size={18} />{isClosed(entry) ? 'Reopen entry' : 'Mark complete'}</button>
        <button onClick={() => onAdvanced(entry)}>Subtasks & more<Icon name="right" size={16} /></button>
      </div>
      <div className="journal-quick-dates" aria-label="Move entry">
        {quickDates(today).filter(item => item.date !== entry.date).map(item => <button key={item.date} onClick={() => run(() => onMove(entry, item.date))}>{item.label}<Icon name="arrow" size={13} /></button>)}
      </div>
      <button className="journal-delete" onClick={() => run(() => onDelete(entry))}>Delete entry</button>
    </fieldset>}
  </Sheet>
}
