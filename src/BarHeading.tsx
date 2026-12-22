import { useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AppBarSlotContext, useIsPhone } from './appBar'

/**
 * A view's heading. On a phone it goes in the app bar (see appBar.ts), so
 * the top of the screen is one bar and not two; on a wider screen it stays
 * where it is written, at the top of the view.
 */
export default function BarHeading({ children }: { children: ReactNode }) {
  const slot = useContext(AppBarSlotContext)
  const phone = useIsPhone()
  if (!phone) return children
  // The bar is not there yet on the very first render: one frame, no more
  return slot ? createPortal(children, slot) : null
}
