import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Icon, { type IconName } from '../journal/Icon'
import { dateKey, dateValue, formatDate, sampleEntries, sampleHabits, shiftDate, TODAY, weekDates, type Entry, type EntryKind } from './fixtures'
import '../journal/Journal.css'

type Tab = 'journal' | 'flow' | 'habits' | 'collections'
type Period = 'day' | 'week' | 'month'
type Sheet = { kind: 'capture' } | { kind: 'detail'; id: string } | { kind: 'carry' } | { kind: 'search' } | null

const tabs: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'journal', label: 'Journal', icon: 'journal' },
  { id: 'flow', label: 'Flow', icon: 'flow' },
  { id: 'habits', label: 'Habits', icon: 'habit' },
  { id: 'collections', label: 'Collections', icon: 'collection' },
]
const kinds: { id: EntryKind; label: string; symbol: string }[] = [
  { id: 'task', label: 'Task', symbol: '•' },
  { id: 'event', label: 'Event', symbol: '○' },
  { id: 'note', label: 'Note', symbol: '–' },
]

function SheetDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement as HTMLElement | null
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => { dialog.close(); previous?.focus() }
  }, [])
  return <dialog ref={ref} className="mp-sheet" aria-label={title} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="mp-sheet-content">
      <div className="mp-sheet-handle" />
      <header className="mp-sheet-header"><h2>{title}</h2><button className="mp-icon-button" onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button></header>
      {children}
    </div>
  </dialog>
}

function EntryForm({ entry, defaultDate, onSave }: { entry?: Entry; defaultDate: string; onSave: (entry: Entry) => void }) {
  const [kind, setKind] = useState<EntryKind>(entry?.kind ?? 'task')
  const [text, setText] = useState(entry?.text ?? '')
  const [date, setDate] = useState(entry?.date ?? defaultDate)
  const [time, setTime] = useState(entry?.time ?? '')
  const [tag, setTag] = useState(entry?.tag ?? '')
  const [priority, setPriority] = useState(entry?.priority ?? false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    // Direct tailnet HTTP previews do not expose the secure-context UUID API.
    const id = entry?.id ?? globalThis.crypto?.randomUUID?.() ?? `prototype-${Date.now()}-${Math.random().toString(36).slice(2)}`
    onSave({ id, text: text.trim(), kind, date, time: kind === 'event' ? time : undefined, tag: tag || undefined, priority: kind === 'task' && priority, done: kind === 'task' && entry?.kind === 'task' ? entry.done : false })
  }
  return <form className="mp-entry-form" onSubmit={submit}>
    <div className="mp-kind-picker" aria-label="Entry type">{kinds.map(k => <button type="button" key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}><span>{k.symbol}</span>{k.label}</button>)}</div>
    <label className="mp-sr-only" htmlFor="mp-entry-text">Entry text</label>
    <textarea id="mp-entry-text" data-autofocus placeholder="What’s on your mind?" value={text} onChange={e => setText(e.target.value)} required rows={3} />
    <div className="mp-form-fields">
      <label><span><Icon name="calendar" size={17} /> When</span><select aria-label="Schedule" value={date === 'someday' ? 'someday' : 'date'} onChange={e => setDate(e.target.value === 'someday' ? 'someday' : defaultDate)}><option value="date">On a day</option><option value="someday">Someday</option></select>{date !== 'someday' && <input aria-label="Entry date" type="date" value={date} required onChange={e => setDate(e.target.value)} />}</label>
      {kind === 'event' && <label><span><Icon name="clock" size={17} /> Time</span><input aria-label="Event time" type="time" value={time} onChange={e => setTime(e.target.value)} /></label>}
      <label><span><Icon name="tag" size={17} /> Collection</span><select aria-label="Collection" value={tag} onChange={e => setTag(e.target.value)}><option value="">None</option><option value="work">Work</option><option value="personal">Personal</option><option value="home">Home</option></select></label>
      {kind === 'task' && <label className="mp-priority-field"><span><Icon name="star" size={17} /> Make it a priority</span><input type="checkbox" checked={priority} onChange={e => setPriority(e.target.checked)} /></label>}
    </div>
    <button className="mp-primary" type="submit" disabled={!text.trim()}>{entry ? 'Save changes' : 'Add to journal'}<Icon name="arrow" size={18} /></button>
  </form>
}

function EntryRow({ entry, onToggle, onOpen }: { entry: Entry; onToggle: (id: string) => void; onOpen: (entry: Entry) => void }) {
  return <li className={`mp-entry mp-entry-${entry.kind}${entry.done ? ' is-done' : ''}`}>
    {entry.kind === 'task' ? <button className="mp-check" onClick={() => onToggle(entry.id)} aria-label={`${entry.done ? 'Reopen' : 'Complete'} ${entry.text}`} aria-pressed={!!entry.done}><span>{entry.done && <Icon name="check" size={13} />}</span></button> : <span className="mp-entry-symbol" aria-label={entry.kind}>{entry.kind === 'note' ? '–' : '○'}</span>}
    <button className="mp-entry-body" onClick={() => onOpen(entry)} aria-label={`Edit ${entry.text}`}>
      {entry.kind === 'event' && <span className="mp-event-time">{entry.time || 'ALL DAY'}<span>EVENT</span></span>}
      <span className="mp-entry-text">{entry.text}</span>
      {entry.tag && !entry.done && <span className={`mp-tag mp-tag-${entry.tag}`}>#{entry.tag}</span>}
    </button>
    {entry.priority && !entry.done && <span className="mp-priority" title="Priority" aria-label="Priority"><Icon name="star" size={15} /></span>}
  </li>
}

function EntryList({ entries, onToggle, onOpen, empty = 'A little room for something new.' }: { entries: Entry[]; onToggle: (id: string) => void; onOpen: (entry: Entry) => void; empty?: string }) {
  if (!entries.length) return <div className="mp-empty"><Icon name="pen" size={24} /><p>{empty}</p><span>Add a task, a thought, or a plan.</span></div>
  return <ul className="mp-entries">{entries.map(entry => <EntryRow key={entry.id} entry={entry} onToggle={onToggle} onOpen={onOpen} />)}</ul>
}

function SearchEntries({ entries, onOpen }: { entries: Entry[]; onOpen: (entry: Entry) => void }) {
  const [query, setQuery] = useState('')
  const matches = entries.filter(e => `${e.text} ${e.tag ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="mp-search"><label className="mp-search-field"><Icon name="search" /><input data-autofocus aria-label="Search journal" placeholder="Find a thought, task, or #tag…" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <p className="mp-eyebrow">{query ? `${matches.length} ${matches.length === 1 ? 'RESULT' : 'RESULTS'}` : 'IN YOUR JOURNAL'}</p>
    <div className="mp-search-results">{matches.map(e => <button key={e.id} onClick={() => onOpen(e)}><span>{e.text}</span><small>{e.date === 'someday' ? 'Someday' : formatDate(e.date, { month: 'short', day: 'numeric' })}{e.tag && ` · #${e.tag}`}</small><Icon name="right" size={16} /></button>)}{!matches.length && <p className="mp-muted">Nothing here yet. Try another word.</p>}</div>
  </div>
}

export default function MobilePrototype() {
  const [entries, setEntries] = useState<Entry[]>(() => structuredClone(sampleEntries))
  const [habits, setHabits] = useState(() => structuredClone(sampleHabits))
  const [tab, setTab] = useState<Tab>('journal')
  const [period, setPeriod] = useState<Period>('day')
  const [date, setDate] = useState(TODAY)
  const [filter, setFilter] = useState<'all' | 'task' | 'note'>('all')
  const [showDone, setShowDone] = useState(false)
  const [sheet, setSheet] = useState<Sheet>(null)
  const [flowPeriod, setFlowPeriod] = useState<'upcoming' | 'someday'>('upcoming')
  const [collection, setCollection] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const scroller = useRef<HTMLElement>(null)
  const week = weekDates(date)
  const dayEntries = entries.filter(e => e.date === date)
  const tasks = dayEntries.filter(e => e.kind === 'task')
  const completed = tasks.filter(e => e.done)
  const carry = entries.filter(e => e.date < TODAY && e.kind === 'task' && !e.done)
  const currentEntry = sheet?.kind === 'detail' ? entries.find(e => e.id === sheet.id) : undefined
  const notify = (text: string, undo?: () => void) => setToast({ text, undo })

  useEffect(() => {
    document.title = 'BuJo — A little room for your day'
    const theme = document.querySelector('meta[name="theme-color"]')
    const previous = theme?.getAttribute('content')
    theme?.setAttribute('content', '#f8f7f2')
    return () => { if (previous) theme?.setAttribute('content', previous) }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const changeTab = (next: Tab) => { setTab(next); scroller.current?.scrollTo({ top: 0 }); setCollection(null) }
  const openEntry = (entry: Entry) => setSheet({ kind: 'detail', id: entry.id })
  const toggle = (id: string) => {
    const entry = entries.find(e => e.id === id)!
    setEntries(prev => prev.map(e => e.id === id ? { ...e, done: !e.done } : e))
    notify(entry.done ? 'Task reopened' : 'One little thing, done.', () => setEntries(prev => prev.map(e => e.id === id ? { ...e, done: entry.done } : e)))
  }
  const moveEntry = (entry: Entry, target: string) => {
    setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, date: target } : e))
    notify(target === TODAY ? 'Moved to today' : target === 'someday' ? 'Saved for someday' : 'Moved to tomorrow', () => setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, date: entry.date } : e)))
  }
  const save = (entry: Entry) => {
    const existing = entries.some(e => e.id === entry.id)
    setEntries(prev => existing ? prev.map(e => e.id === entry.id ? entry : e) : [...prev, entry])
    setSheet(null)
    if (entry.date === 'someday') { changeTab('flow'); setFlowPeriod('someday') }
    else { changeTab('journal'); setPeriod('day'); setDate(entry.date); setFilter('all'); if (entry.done) setShowDone(true) }
    notify(existing ? 'Changes saved' : 'A little less on your mind.')
  }
  const list = (items: Entry[], empty?: string) => <EntryList entries={items} onToggle={toggle} onOpen={openEntry} empty={empty} />
  const shiftPeriod = (direction: number) => {
    if (period === 'month') {
      const next = dateValue(date)
      next.setDate(1)
      next.setMonth(next.getMonth() + direction)
      setDate(dateKey(next))
    } else setDate(shiftDate(date, direction * 7))
  }
  const habitToggle = (id: string, day: number) => setHabits(prev => prev.map(h => h.id === id ? { ...h, days: h.days.map((done, i) => i === day ? !done : done) } : h))

  return <div className="journal-app journal-demo">
    <aside className="mp-presentation">
      <a className="mp-presentation-brand" href="/"><span className="mp-brand-mark"><i /><i /><i /><i /></span>bujo<span className="mp-concept-label">MOBILE CONCEPT / 01</span></a>
      <div className="mp-presentation-copy"><p className="mp-eyebrow">A MORE INTENTIONAL EVERYDAY</p><h1>A little room<br />for <em>your day.</em></h1><p>Your tasks, passing thoughts, and plans.<br />A quieter place to keep them all.</p>
        <div className="mp-design-notes"><div><span>01</span><p><strong>Today, with a little perspective.</strong>One journal. Zoom from a day to a month.</p></div><div><span>02</span><p><strong>Less reaching. More doing.</strong>Four destinations, one easy place to capture.</p></div><div><span>03</span><p><strong>Keep the ritual. Lose the friction.</strong>Familiar bullets, gentle habits, a fresh start.</p></div></div>
      </div>
      <footer><span className="mp-live-dot" />Interactive prototype · Sample journal<span>Made for a smaller screen.</span></footer>
    </aside>

    <div className="mp-phone">
      <header className="mp-topbar"><button className="mp-brand" aria-label="Go to today" onClick={() => { changeTab('journal'); setDate(TODAY); setPeriod('day') }}><span className="mp-brand-mark"><i /><i /><i /><i /></span>bujo<span className="mp-brand-period">.</span></button><div className="mp-topbar-right"><span className="mp-edition">a little, every day</span><button className="mp-icon-button" aria-label="Search entries" onClick={() => setSheet({ kind: 'search' })}><Icon name="search" size={21} /></button></div></header>

      <main className="mp-scroll" ref={scroller} id="mp-main">
        {tab === 'journal' && <>
          <section className="mp-page-heading"><div><p className="mp-eyebrow">{formatDate(date, { month: 'long', year: 'numeric' })}</p><h1>{period === 'day' ? <>{formatDate(date, { weekday: 'long' })}<span className="mp-heading-comma">,</span> {dateValue(date).getDate()}</> : period === 'week' ? 'A week at a time.' : 'The bigger picture.'}</h1><p className="mp-heading-subtitle">{date === TODAY && period === 'day' ? 'A little focus. A little festive.' : period === 'day' ? 'A fresh page, at your own pace.' : period === 'week' ? 'A little intention for the days ahead.' : 'Make space for what’s coming.'}</p></div>{period === 'day' && <div className="mp-progress" aria-label={`${completed.length} of ${tasks.length} tasks complete`}><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle cx="22" cy="22" r="19" pathLength="100" strokeDasharray={`${tasks.length ? completed.length / tasks.length * 100 : 0} 100`} /></svg><span>{completed.length}<small>/{tasks.length}</small></span></div>}</section>
          <div className="mp-period-switch" aria-label="Journal view">{(['day', 'week', 'month'] as const).map(p => <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p[0].toUpperCase() + p.slice(1)}</button>)}</div>

          <div className="mp-date-tools"><button className="mp-icon-button" aria-label={`Previous ${period === 'month' ? 'month' : 'week'}`} onClick={() => shiftPeriod(-1)}><Icon name="left" size={15} /></button><span>{period === 'month' ? formatDate(date, { month: 'long', year: 'numeric' }) : `${formatDate(week[0], { month: 'short', day: 'numeric' })} – ${formatDate(week[6], { day: 'numeric', ...(week[0].slice(0, 7) !== week[6].slice(0, 7) ? { month: 'short' as const } : {}) })}`}</span><button className="mp-today-button" onClick={() => setDate(TODAY)}>Today</button><button className="mp-icon-button" aria-label={`Next ${period === 'month' ? 'month' : 'week'}`} onClick={() => shiftPeriod(1)}><Icon name="right" size={15} /></button></div>

          {period !== 'month' && <div className="mp-week-strip" aria-label="Choose a day">{week.map(d => <button key={d} className={`${d === date ? 'is-selected' : ''}${d === TODAY ? ' is-today' : ''}`} aria-label={formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })} aria-pressed={d === date} onClick={() => { setDate(d); setPeriod('day') }}><span>{formatDate(d, { weekday: 'short' }).slice(0, 1)}</span><strong>{dateValue(d).getDate()}</strong><i className={entries.some(e => e.date === d && !e.done) ? 'has-entries' : ''} /></button>)}</div>}

          {period === 'month' && <div className="mp-month-grid"><div className="mp-month-labels">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div><div className="mp-month-days">{(() => {
            const start = dateValue(`${date.slice(0, 7)}-01`)
            const offset = (start.getDay() + 6) % 7
            const count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
            return [...Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />), ...Array.from({ length: count }, (_, i) => {
              const d = `${date.slice(0, 7)}-${String(i + 1).padStart(2, '0')}`
              return <button key={d} aria-label={formatDate(d, { month: 'long', day: 'numeric' })} className={d === TODAY ? 'is-today' : ''} onClick={() => { setDate(d); setPeriod('day') }}>{i + 1}<i className={entries.some(e => e.date === d) ? 'has-entries' : ''} /></button>
            })]
          })()}</div></div>}

          {period === 'day' && <>
            {date === TODAY && carry.length > 0 && <button className="mp-carry-banner" onClick={() => setSheet({ kind: 'carry' })}><span className="mp-carry-icon"><Icon name="carry" size={19} /></span><span><strong>A fresh start?</strong> {carry.length} tasks to carry forward</span><Icon name="right" size={15} /></button>}
            <div className="mp-section-heading"><h2>{date === TODAY ? 'Today’s log' : 'Daily log'}<span>{tasks.filter(e => !e.done).length} open</span></h2><div className="mp-filters" aria-label="Filter entries">{(['all', 'task', 'note'] as const).map(f => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'task' ? 'Tasks' : 'Notes'}</button>)}</div></div>
            {list(dayEntries.filter(e => !e.done && (filter === 'all' || e.kind === filter)))}
            {completed.length > 0 && filter !== 'note' && <div className="mp-completed"><button className="mp-completed-toggle" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}><Icon name="check" size={15} /><span>{completed.length} little things, done</span><Icon name={showDone ? 'down' : 'right'} size={14} /></button>{showDone && list(completed)}</div>}
            <section className="mp-daily-habits"><div className="mp-section-heading"><h2>Small rituals</h2><button className="mp-text-button" onClick={() => changeTab('habits')}>See all<Icon name="right" size={13} /></button></div><div className="mp-habit-pills">{habits.map(h => {
              const dayIndex = weekDates(TODAY).indexOf(date)
              const done = dayIndex >= 0 && h.days[dayIndex]
              return <button key={h.id} aria-pressed={!!done} disabled={date > TODAY || dayIndex < 0} onClick={() => habitToggle(h.id, dayIndex)}><Icon name={done ? 'check' : h.icon} size={16} />{h.id === 'reading' ? 'Read' : h.id === 'outside' ? 'Get outside' : 'Journal'}</button>
            })}</div></section>
            <p className="mp-page-footnote">One thing at a time is enough.</p>
          </>}

          {period === 'week' && <section className="mp-agenda"><div className="mp-section-heading"><h2>This week’s pages</h2><span className="mp-muted">{entries.filter(e => week.includes(e.date) && e.kind === 'task' && !e.done).length} open tasks</span></div>{week.map(d => <section key={d} className="mp-agenda-day"><button className="mp-agenda-date" onClick={() => { setDate(d); setPeriod('day') }}><span className={d === TODAY ? 'is-today' : ''}>{dateValue(d).getDate()}</span><strong>{formatDate(d, { weekday: 'long' })}{d === TODAY && <small>TODAY</small>}</strong><Icon name="right" size={15} /></button>{list(entries.filter(e => e.date === d && !e.done), 'Nothing planned. Room to breathe.')}</section>)}</section>}
          {period === 'month' && <section className="mp-month-agenda"><div className="mp-section-heading"><h2>On the horizon</h2></div>{list(entries.filter(e => e.date.startsWith(date.slice(0, 7)) && e.date >= date && !e.done && e.kind !== 'note'))}</section>}
        </>}

        {tab === 'flow' && <>
          <section className="mp-page-heading"><div><p className="mp-eyebrow">A LITTLE PERSPECTIVE</p><h1>Let it flow.</h1><p className="mp-heading-subtitle">What’s next, without the noise.</p></div><span className="mp-heading-art"><Icon name="flow" size={30} /></span></section>
          <div className="mp-period-switch mp-two-options">{(['upcoming', 'someday'] as const).map(p => <button key={p} aria-pressed={flowPeriod === p} onClick={() => setFlowPeriod(p)}>{p === 'upcoming' ? 'Coming up' : 'Someday'}</button>)}</div>
          <div className="mp-flow-intro"><Icon name={flowPeriod === 'upcoming' ? 'sun' : 'pen'} size={20} /><p>{flowPeriod === 'upcoming' ? 'The closer it is, the clearer it gets.' : 'Good ideas don’t always need a date.'}</p></div>
          {flowPeriod === 'someday' ? list(entries.filter(e => e.date === 'someday' && !e.done)) : [
            { label: 'Today', subtitle: 'December 24', matches: (e: Entry) => e.date === TODAY },
            { label: 'Tomorrow', subtitle: 'December 25', matches: (e: Entry) => e.date === shiftDate(TODAY, 1) },
            { label: 'A little later', subtitle: 'The rest of December', matches: (e: Entry) => e.date > shiftDate(TODAY, 1) && e.date <= '2026-12-31' },
            { label: 'A new chapter', subtitle: 'January 2027', matches: (e: Entry) => e.date.startsWith('2027-01') },
          ].map(section => <section className="mp-flow-section" key={section.label}><div className="mp-flow-heading"><i /><h2>{section.label}</h2><span>{section.subtitle}</span></div>{list(entries.filter(e => section.matches(e) && !e.done))}</section>)}
        </>}

        {tab === 'habits' && <>
          <section className="mp-page-heading"><div><p className="mp-eyebrow">PROGRESS, AT YOUR PACE</p><h1>Small rituals.</h1><p className="mp-heading-subtitle">Good days grow from little things.</p></div><span className="mp-heading-art"><Icon name="habit" size={34} /></span></section>
          <div className="mp-habit-summary"><div><span className="mp-eyebrow">THIS WEEK</span><strong>{habits.reduce((sum, h) => sum + h.days.filter(Boolean).length, 0)}<em> moments for you</em></strong><p>No perfect streaks needed. Just keep coming back.</p></div><div className="mp-habit-flower" aria-hidden="true">✳</div></div>
          <div className="mp-section-heading"><h2>Your weekly rhythm</h2><span className="mp-muted">Dec 21 – 27</span></div>
          <div className="mp-habit-cards">{habits.map(h => <section className="mp-habit-card" key={h.id}><header><span className="mp-habit-icon"><Icon name={h.icon} size={21} /></span><h3>{h.name}</h3><span>{h.days.filter(Boolean).length} / 4 days</span></header><div className="mp-habit-week">{weekDates(TODAY).map((d, i) => <div key={d}><span className={d === TODAY ? 'is-today' : ''}>{formatDate(d, { weekday: 'short' }).slice(0, 1)}</span><button aria-label={`${h.days[i] ? 'Uncheck' : 'Check'} ${h.name} for ${formatDate(d, { weekday: 'long' })}`} aria-pressed={h.days[i]} disabled={d > TODAY} onClick={() => habitToggle(h.id, i)}>{h.days[i] ? <Icon name="check" size={17} /> : <span>·</span>}</button></div>)}</div></section>)}</div>
          <p className="mp-ritual-note"><Icon name="habit" size={20} /><span>Some days, showing up is the whole achievement.</span></p>
        </>}

        {tab === 'collections' && <>
          <section className="mp-page-heading"><div><p className="mp-eyebrow">THE THREADS OF YOUR LIFE</p><h1>{collection ? `${collection[0].toUpperCase()}${collection.slice(1)}.` : 'All in its place.'}</h1><p className="mp-heading-subtitle">{collection ? `Everything you’ve gathered in #${collection}.` : 'Gather related thoughts, wherever they land.'}</p></div><span className="mp-heading-art"><Icon name="collection" size={30} /></span></section>
          {collection ? <><button className="mp-back-link" onClick={() => setCollection(null)}><Icon name="left" size={15} />All collections</button>{list(entries.filter(e => e.tag === collection && !e.done))}<div className="mp-section-heading"><h2>Already done</h2></div>{list(entries.filter(e => e.tag === collection && e.done), 'More little wins to come.')}</> : <><div className="mp-collection-grid">{[
            { tag: 'personal', title: 'For yourself', description: 'The things that make life yours.', icon: 'sun' as const },
            { tag: 'work', title: 'Good work', description: 'Ideas, focus, and forward motion.', icon: 'book' as const },
            { tag: 'home', title: 'Closer to home', description: 'A little care for your corner of the world.', icon: 'habit' as const },
          ].map(c => <button key={c.tag} className={`mp-collection-card mp-collection-${c.tag}`} onClick={() => setCollection(c.tag)}><span className="mp-collection-top"><Icon name={c.icon} size={26} /><span>#{c.tag}</span></span><h2>{c.title}</h2><p>{c.description}</p><span className="mp-collection-bottom">{entries.filter(e => e.tag === c.tag && !e.done).length} entries<Icon name="arrow" size={18} /></span></button>)}</div><p className="mp-page-footnote">Different pages. The same story.</p></>}
        </>}
      </main>

      <div className="mp-capture-dock"><button className="mp-capture" onClick={() => setSheet({ kind: 'capture' })}><Icon name="plus" size={20} />New entry</button></div>
      <nav className="mp-bottom-nav" aria-label="Main navigation">{tabs.map(t => <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => changeTab(t.id)}><span><Icon name={t.icon} size={22} /></span>{t.label}<i /></button>)}</nav>
      <div className="mp-toast-region" role="status" aria-live="polite">{toast && <div className="mp-toast"><Icon name="check" size={16} /><span>{toast.text}</span>{toast.undo && <button onClick={() => { toast.undo?.(); setToast(null) }}>Undo</button>}</div>}</div>

      {sheet && <SheetDialog key={sheet.kind} title={sheet.kind === 'capture' ? 'A little less on your mind.' : sheet.kind === 'detail' ? 'A moment for the details.' : sheet.kind === 'search' ? 'Find your thread.' : 'Turn a fresh page.'} onClose={() => setSheet(null)}>
        {sheet.kind === 'capture' && <EntryForm defaultDate={tab === 'journal' ? date : TODAY} onSave={save} />}
        {sheet.kind === 'detail' && currentEntry && <><EntryForm key={currentEntry.id} entry={currentEntry} defaultDate={TODAY} onSave={save} /><div className="mp-detail-actions">{currentEntry.kind === 'task' && <button onClick={() => { toggle(currentEntry.id); setSheet(null) }}><Icon name="check" size={18} />{currentEntry.done ? 'Reopen task' : 'Mark complete'}</button>}<button onClick={() => { moveEntry(currentEntry, shiftDate(TODAY, 1)); setSheet(null) }}><Icon name="arrow" size={18} />Move to tomorrow</button></div></>}
        {sheet.kind === 'search' && <SearchEntries entries={entries} onOpen={openEntry} />}
        {sheet.kind === 'carry' && <><p className="mp-sheet-description">A few things from earlier. Keep what matters, and give the rest a little room.</p><div className="mp-carry-list">{carry.map(e => <div key={e.id}><span className="mp-carry-bullet">•</span><div><strong>{e.text}</strong><small>From {formatDate(e.date, { weekday: 'short', month: 'short', day: 'numeric' })}</small><div className="mp-carry-actions"><button onClick={() => moveEntry(e, TODAY)}>Today<Icon name="arrow" size={14} /></button><button onClick={() => moveEntry(e, 'someday')}>Someday</button><button onClick={() => toggle(e.id)}>Done<Icon name="check" size={14} /></button></div></div></div>)}</div>{!carry.length && <div className="mp-caught-up"><Icon name="sun" size={42} /><h3>A fresh page, just for you.</h3><p>You’ve made room for today.</p><button className="mp-primary" onClick={() => setSheet(null)}>Back to today<Icon name="arrow" size={18} /></button></div>}</>}
      </SheetDialog>}
    </div>
  </div>
}
