interface Props {
  /** Completed and dropped entries currently left out of the list */
  hidden: number
  showing: boolean
  onToggle: () => void
}

/**
 * Lists that are not about one day — the future log, a tag — fill up with
 * what is long done. Those are left out unless asked for, with this.
 */
export default function ClosedToggle({ hidden, showing, onToggle }: Props) {
  if (!showing && hidden === 0) return null
  return (
    <button
      type="button"
      className="closed-toggle"
      onClick={onToggle}
      aria-pressed={showing}
      title="Completed and dropped entries"
    >
      {showing ? 'Hide completed' : `Show ${hidden} completed`}
    </button>
  )
}
