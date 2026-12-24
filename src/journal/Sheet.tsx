import { useEffect, useRef, type ReactNode } from 'react'
import Icon from './Icon'

export default function Sheet({ title, onClose, children }: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressedBackdrop = useRef(false)
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement as HTMLElement | null
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => { dialog.close(); previous?.focus() }
  }, [])
  return (
    <dialog ref={ref} className="mp-sheet journal-sheet" aria-label={title}
      onCancel={e => { e.preventDefault(); onClose() }}
      onPointerDown={e => { pressedBackdrop.current = e.target === e.currentTarget }}
      onClick={e => { if (e.target === e.currentTarget && pressedBackdrop.current) onClose() }}>
      <div className="mp-sheet-content">
        <div className="mp-sheet-handle" />
        <header className="mp-sheet-header">
          <h2>{title}</h2>
          <button className="mp-icon-button" onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
