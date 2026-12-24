import { useState, type CSSProperties } from 'react'
import { isClosed, setTagColor, type BujoEntry, type TagDoc } from '../db'
import { FALLBACK_TAG_COLOR } from '../tagColors'
import { showError } from '../toast'
import { EntrySection, type EntryActions } from './EntryList'
import Icon from './Icon'

export default function Collections({ tag, tags, entries, onBack, ...actions }: EntryActions & {
  tag: string | null; tags: TagDoc[]; entries: BujoEntry[]; onBack: () => void
}) {
  const [colorBusy, setColorBusy] = useState(false)
  const color = tags.find(item => item.name === tag)?.color ?? FALLBACK_TAG_COLOR
  const names = [...new Set([...tags.map(item => item.name), ...entries.flatMap(entry => entry.tags ?? [])])].sort()
  return <>
    <section className="mp-page-heading"><div><p className="mp-eyebrow">THE THREADS OF YOUR LIFE</p><h1>{tag ? `#${tag}` : 'All in its place.'}</h1><p className="mp-heading-subtitle">{tag ? 'Everything you’ve gathered, across all your days.' : 'Gather related thoughts, wherever they land.'}</p></div><span className="mp-heading-art"><Icon name="collection" size={30} /></span></section>
    {tag ? <>
      <div className="journal-collection-tools"><button className="mp-back-link" onClick={onBack}><Icon name="left" size={15} />All collections</button>
        <label className="journal-color-picker">Color<input type="color" aria-label="Collection color" value={color} disabled={colorBusy} onChange={async e => {
          setColorBusy(true)
          try { await setTagColor(tag, e.target.value) } catch (err) { showError(err) } finally { setColorBusy(false) }
        }} /></label>
      </div>
      <EntrySection entries={entries.filter(entry => entry.tags?.includes(tag))} showDate {...actions} />
    </> : <>
      <div className="mp-collection-grid">{names.map((name, i) => {
        const accent = tags.find(item => item.name === name)?.color ?? FALLBACK_TAG_COLOR
        const items = entries.filter(entry => entry.tags?.includes(name) && !isClosed(entry))
        return <button key={name} className="mp-collection-card journal-collection-card" style={{ '--collection-color': accent } as CSSProperties} onClick={() => actions.onTag(name)}>
          <span className="mp-collection-top"><Icon name={(['sun', 'book', 'habit'] as const)[i % 3]} size={26} /><span>#{name}</span></span>
          <h2>{name[0]?.toUpperCase()}{name.slice(1)}</h2><p>{items.filter(entry => entry.status === 'task').length} open tasks</p>
          <span className="mp-collection-bottom">{items.length} entries<Icon name="arrow" size={18} /></span>
        </button>
      })}</div>
      {!names.length && <div className="mp-empty"><Icon name="tag" size={30} /><p>A place for every part of life.</p><span>Add #tags to an entry to start a collection.</span></div>}
      <p className="mp-page-footnote">Different pages. The same story.</p>
    </>}
  </>
}
