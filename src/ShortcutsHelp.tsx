import { useEffect, useRef } from 'react'
import { Close } from './Icons'

/** On the catch-up screen, where each key decides the task in focus */
const CATCH_UP: [keys: string[], what: string][] = [
  [['J', 'K'], 'Next / previous task'],
  [['T', 'M'], 'Today / tomorrow'],
  [['W', 'N'], 'This week / next week, no day yet'],
  [['S'], 'Someday'],
  [['D', 'X'], 'Done / drop'],
]

const SHORTCUTS: [keys: string[], what: string][] = [
  [['1', '2', '3', '4', '5', '6'], 'Flow, Daily, Weekly, Monthly, Future, Tags'],
  [['←', '→'], 'Previous / next day, week or month'],
  [['T'], 'Back to today'],
  [['N'], 'New entry (opens the box; Esc closes it)'],
  [['Enter'], 'Edit the focused entry; save an edit'],
  [['Ctrl', 'Enter'], 'Save the details panel'],
  [['Esc'], 'Cancel an edit; close a panel'],
  [['?'], 'This help'],
]

export default function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby="shortcuts-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="sheet-content">
        <header className="sheet-header">
          <h2 id="shortcuts-title">Keyboard shortcuts</h2>
          <button type="button" className="icon-btn icon-btn-plain" onClick={onClose} aria-label="Close">
            <Close />
          </button>
        </header>
        {(
          [
            ['', SHORTCUTS],
            ['Catching up', CATCH_UP],
          ] as const
        ).map(([title, list]) => (
          <div key={title}>
            {title && <h3 className="shortcuts-title">{title}</h3>}
            <dl className="shortcuts">
              {list.map(([keys, what]) => (
                <div key={what}>
                  <dt>
                    {keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
        <p className="task-detail-meta">BuJo v{__APP_VERSION__}</p>
      </div>
    </dialog>
  )
}
