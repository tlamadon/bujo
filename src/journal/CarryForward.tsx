import { useState } from 'react'
import { UNSCHEDULED, carryForwardDate, stripTags, type BujoEntry } from '../db'
import { closeWithUndo, rescheduleWithUndo } from '../entryActions'
import { formatDateValue } from '../format'
import Icon from './Icon'
import Sheet from './Sheet'

export default function CarryForward({ entries, today, onClose }: { entries: BujoEntry[]; today: string; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    try { await action() } catch (err) { setError(err instanceof Error ? err.message : 'Could not update this entry.') } finally { setBusy(false) }
  }
  return <Sheet title="Turn a fresh page." onClose={onClose}>
    <p className="mp-sheet-description">A few things from earlier. Keep what matters, and give the rest a little room.</p>
    {error && <p className="journal-form-error" role="alert">{error}</p>}
    <div className="mp-carry-list">{entries.map(entry => {
      const target = carryForwardDate(entry.date, today)!
      const label = target === today ? 'Today' : target.length === 7 ? 'This month' : 'This week'
      return <div key={entry._id}><span className="mp-carry-bullet">•</span><div><strong>{stripTags(entry.body) || entry.body}</strong><small>From {formatDateValue(entry.date)}</small>
        <div className="mp-carry-actions">
          <button disabled={busy} onClick={() => run(() => rescheduleWithUndo(entry, target))}>{label}<Icon name="arrow" size={14} /></button>
          <button disabled={busy} onClick={() => run(() => rescheduleWithUndo(entry, UNSCHEDULED))}>Someday</button>
          <button disabled={busy} onClick={() => run(() => closeWithUndo(entry, 'completed'))}>Done<Icon name="check" size={14} /></button>
          <button disabled={busy} onClick={() => run(() => closeWithUndo(entry, 'dropped'))}>Drop</button>
        </div>
      </div></div>
    })}</div>
    {!entries.length && <div className="mp-caught-up"><Icon name="sun" size={42} /><h3>A fresh page, just for you.</h3><p>You’ve made room for today.</p><button className="mp-primary" onClick={onClose}>Back to today<Icon name="arrow" size={18} /></button></div>}
  </Sheet>
}
