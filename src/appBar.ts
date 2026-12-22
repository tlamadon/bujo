// On a phone there is one bar at the top, and it is the view's own heading:
// the day with its previous / next, a tag with its way back. The app bar
// leaves a slot for it, and a view's heading is rendered there (BarHeading)
// instead of at the top of the page, under a bar of its own.

import { createContext, useSyncExternalStore } from 'react'

/** From here up the navigation is in the app bar: the same line as in App.css */
const WIDE = '(min-width: 768px)'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Whether the screen is a phone's: narrower than the tablet layout. */
export function useIsPhone(): boolean {
  return !useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches)
}

/** The place in the app bar for the heading of the view on screen */
export const AppBarSlotContext = createContext<HTMLElement | null>(null)
