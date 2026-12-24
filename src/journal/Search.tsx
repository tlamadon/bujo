import { useState } from 'react'
import { stripTags, type BujoEntry } from '../db'
import { formatDateValue } from '../format'
import Icon from './Icon'
import Sheet from './Sheet'

export default function Search({ entries, onOpen, onClose }: {
  entries: BujoEntry[]; onOpen: (entry: BujoEntry) => void; onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const matches = entries.filter(entry => entry.body.toLowerCase().includes(query.trim().toLowerCase()))
  return <Sheet title="Find your thread." onClose={onClose}>
    <div className="mp-search"><label className="mp-search-field"><Icon name="search" /><input data-autofocus aria-label="Search journal" placeholder="Find a thought, task, or #tag…" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <p className="mp-eyebrow">{query ? `${matches.length} ${matches.length === 1 ? 'RESULT' : 'RESULTS'}` : 'IN YOUR JOURNAL'}</p>
      <div className="mp-search-results">{matches.map(entry => <button key={entry._id} onClick={() => onOpen(entry)}><span>{stripTags(entry.body) || entry.body}</span><small>{formatDateValue(entry.date)}{entry.tags?.map(tag => ` · #${tag}`)}</small><Icon name="right" size={16} /></button>)}{!matches.length && <p className="mp-muted">Nothing here yet. Try another word.</p>}</div>
    </div>
  </Sheet>
}
