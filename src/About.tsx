import { useEffect, useRef, useState } from 'react'
import type { AppUpdate, UpdateCheck } from './appUpdate'
import { Close } from './Icons'

const RESULT: Record<UpdateCheck, string> = {
  latest: 'This is the latest version.',
  found: 'A new version is being fetched…',
  failed: 'Could not check: the server cannot be reached, or the sign-in has expired.',
}

/** Which version this is, and a way to get the next one. */
export default function About({ update, onClose }: { update: AppUpdate; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<UpdateCheck | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const check = async () => {
    setChecking(true)
    setResult(await update.check())
    setChecking(false)
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby="about-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="sheet-content">
        <header className="sheet-header">
          <h2 id="about-title">BuJo v{__APP_VERSION__}</h2>
          <button type="button" className="icon-btn icon-btn-plain" onClick={onClose} aria-label="Close">
            <Close />
          </button>
        </header>

        {update.available ? (
          <>
            <p className="about-status">A new version is ready.</p>
            <p className="hint about-hint">Updating reloads the app. Your entries are kept: they are stored on this device.</p>
            <div className="sheet-actions">
              <button type="button" className="btn btn-primary" onClick={update.apply} disabled={update.applying}>
                {update.applying ? 'Updating…' : 'Update now'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="about-status" role="status">
              {checking ? 'Checking…' : result ? RESULT[result] : 'The app looks for a new version each time you come back to it.'}
            </p>
            <div className="sheet-actions">
              <button type="button" className="btn" onClick={check} disabled={checking}>
                Check for updates
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
