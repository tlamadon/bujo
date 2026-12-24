import { UNSCHEDULED, addDays, type BujoEntry } from '../db'
import { formatDateValue } from '../format'
import { navigate } from '../router'
import { EntrySection, type EntryActions } from './EntryList'
import Icon from './Icon'
import { upcomingGroups } from './model'

export default function Flow({ entries, today, someday, ...actions }: EntryActions & {
  entries: BujoEntry[]; today: string; someday: boolean
}) {
  return <>
    <section className="mp-page-heading"><div><p className="mp-eyebrow">A LITTLE PERSPECTIVE</p><h1>Let it flow.</h1><p className="mp-heading-subtitle">What’s next, without the noise.</p></div><span className="mp-heading-art"><Icon name="flow" size={30} /></span></section>
    <div className="mp-period-switch mp-two-options">
      <button aria-pressed={!someday} onClick={() => navigate({ view: 'flow' })}>Coming up</button>
      <button aria-pressed={someday} onClick={() => navigate({ view: 'future' })}>Someday</button>
    </div>
    <div className="mp-flow-intro"><Icon name={someday ? 'pen' : 'sun'} size={20} /><p>{someday ? 'Good ideas don’t always need a date.' : 'The closer it is, the clearer it gets.'}</p></div>
    {someday ? <EntrySection entries={entries.filter(entry => entry.date === UNSCHEDULED)} {...actions} /> : upcomingGroups(entries, today).map(group => (
      <section className="mp-flow-section" key={group.date}>
        <div className="mp-flow-heading"><i /><h2>{group.date === today ? 'Today' : group.date === addDays(today, 1) ? 'Tomorrow' : formatDateValue(group.date)}</h2></div>
        <EntrySection entries={group.entries} {...actions} empty="A little room to breathe." />
      </section>
    ))}
  </>
}
