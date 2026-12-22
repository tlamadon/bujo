// Asking for the new-entry box from elsewhere in the app: the N key, and the
// "+" of the phone's tab bar.

const COMPOSE_EVENT = 'bujo:compose'

/** Open the new-entry box of the view on screen. */
export function requestCompose(): void {
  window.dispatchEvent(new Event(COMPOSE_EVENT))
}

export function onComposeRequest(listener: () => void): () => void {
  window.addEventListener(COMPOSE_EVENT, listener)
  return () => window.removeEventListener(COMPOSE_EVENT, listener)
}
