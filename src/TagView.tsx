import { useContext, useMemo, useState } from 'react'
import { addEntry, isClosed, setTagColor, UNSCHEDULED, type BujoEntry } from './db'
import BarHeading from './BarHeading'
import ClosedToggle from './ClosedToggle'
import Composer, { type NewEntry } from './Composer'
import EntryRow from './EntryRow'
import { formatDateCompact } from './format'
import { useAllEntries, useEntriesForTag, useTags } from './hooks'
import { ChevronLeft } from './Icons'
import { navigate, routeHash } from './router'
import { hiddenClosedCount } from './statusMeta'
import { FALLBACK_TAG_COLOR, TagColorsContext, readableTextColor } from './tagColors'
import { showError } from './toast'
import { useStableList } from './useStableList'

const COLOR_PALETTE = [
  '#7aa2d4', '#d4a27a', '#b39ddb', '#4caf50', '#e57373',
  '#4dd0e1', '#fff176', '#a1887f', '#90a4ae', '#f48fb1',
  '#81c784', '#ffb74d', '#64b5f6', '#ba68c8', '#ef5350',
]

const entryId = (entry: BujoEntry) => entry._id
const newestFirst = (a: BujoEntry, b: BujoEntry) => b.createdAt - a.createdAt
const notClosed = (entry: BujoEntry) => !isClosed(entry)

interface TagDetailProps {
  tagName: string
  onOpenDetail?: (entry: BujoEntry) => void
  onTagClick?: (tagName: string) => void
}

function TagDetail({ tagName, onOpenDetail, onTagClick }: TagDetailProps) {
  const color = useContext(TagColorsContext).get(tagName) ?? FALLBACK_TAG_COLOR
  // What is completed or dropped is left out unless asked for. Something
  // ticked off while the list is on screen stays where it is until then.
  const [showClosed, setShowClosed] = useState(false)
  const allEntries = useEntriesForTag(tagName)
  const entries = useStableList(allEntries, {
    id: entryId,
    compare: newestFirst,
    include: showClosed ? undefined : notClosed,
    resetKey: `${tagName}:${showClosed}`,
  })
  const hidden = hiddenClosedCount(allEntries, entries)
  const open = (allEntries ?? []).filter((e) => e.status === 'task').length
  const [showColorPicker, setShowColorPicker] = useState(false)

  const pickColor = async (next: string) => {
    setShowColorPicker(false)
    try {
      await setTagColor(tagName, next)
    } catch (err) {
      showError(err)
    }
  }

  const handleAdd = ({ status, body, date, time }: NewEntry) => {
    // Auto-include the tag if not already present
    const tagged = new RegExp(`#${tagName}(?![a-zA-Z0-9_-])`, 'i').test(body) ? body : `${body} #${tagName}`
    return addEntry(date, status, tagged, time ? { time } : {})
  }

  return (
    <div className="tag-detail">
      <BarHeading>
        <div className="tag-detail-header">
          <button
            type="button"
            className="icon-btn"
            onClick={() => navigate({ view: 'tags', tag: null })}
            aria-label="All tags"
            title="All tags"
          >
            <ChevronLeft />
          </button>
          <h2 className="tag-pill tag-pill-large" style={{ background: color, color: readableTextColor(color) }}>
            #{tagName}
          </h2>
          <span className="tag-entry-count">
            {allEntries === undefined ? '' : `${open} open`}
          </span>
          <button
            type="button"
            className="tag-color-btn"
            onClick={() => setShowColorPicker(!showColorPicker)}
            aria-label="Change color"
            aria-expanded={showColorPicker}
            title="Change color"
          >
            <span style={{ background: color }} />
          </button>
        </div>
      </BarHeading>

      {showColorPicker && (
        <div className="tag-color-picker" role="group" aria-label="Tag color">
          {COLOR_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              className={`tag-color-swatch ${c === color ? 'active' : ''}`}
              onClick={() => pickColor(c)}
              aria-label={`Color ${c}`}
              aria-pressed={c === color}
            >
              <span style={{ background: c }} />
            </button>
          ))}
        </div>
      )}

      {entries === undefined ? (
        <p className="loading">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="empty">{hidden > 0 ? 'Nothing open with this tag.' : 'No entries with this tag.'}</p>
      ) : (
        <ul className="entry-list">
          {entries.map((entry) => (
            <EntryRow
              key={entry._id}
              entry={entry}
              meta={formatDateCompact(entry.date)}
              hideTag={tagName}
              onOpenDetail={onOpenDetail}
              onTagClick={onTagClick}
            />
          ))}
        </ul>
      )}

      <ClosedToggle hidden={hidden} showing={showClosed} onToggle={() => setShowClosed(!showClosed)} />

      <Composer placeholder={`New task in #${tagName}…`} defaultDate={UNSCHEDULED} onAdd={handleAdd} />
    </div>
  )
}

interface Props {
  /** The tag to show, or null for the list of all tags */
  tag: string | null
  onOpenDetail?: (entry: BujoEntry) => void
  onTagClick?: (tagName: string) => void
}

export default function TagView({ tag, onOpenDetail, onTagClick }: Props) {
  const tags = useTags()

  // Open tasks per tag, for the list of collections
  const allEntries = useAllEntries()
  const openByTag = useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of allEntries ?? []) {
      if (entry.status !== 'task') continue
      for (const name of entry.tags ?? []) counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return counts
  }, [allEntries])

  if (tag) {
    // Keyed by tag, so moving from one tag to another starts clean
    return <TagDetail key={tag} tagName={tag} onOpenDetail={onOpenDetail} onTagClick={onTagClick} />
  }

  return (
    <div className="tag-view">
      <BarHeading>
        <h2 className="view-title">Collections</h2>
      </BarHeading>
      <p className="view-intro">Everything sharing a #tag, across all days.</p>
      {tags === undefined ? (
        <p className="loading">Loading…</p>
      ) : tags.length === 0 ? (
        <p className="empty">No tags yet. Add #tags to your entries to create collections.</p>
      ) : (
        <div className="tag-grid">
          {tags.map((t) => {
            const open = openByTag.get(t.name) ?? 0
            return (
              <a key={t.name} className="tag-card" href={routeHash({ view: 'tags', tag: t.name })}>
                <span className="tag-card-color" style={{ background: t.color }} />
                <span className="tag-card-name">#{t.name}</span>
                {open > 0 && (
                  <span className="tag-card-count" title={`${open} open ${open === 1 ? 'task' : 'tasks'}`}>
                    {open}
                    <span className="visually-hidden"> open {open === 1 ? 'task' : 'tasks'}</span>
                  </span>
                )}
              </a>
            )
          })}
        </div>
      )}
    </div>
  )
}
