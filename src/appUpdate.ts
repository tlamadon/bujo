// Knowing that a newer version of the app has been deployed, and switching
// to it.
//
// A browser looks for a new service worker when a page is opened. An app
// kept on a phone's home screen is hardly ever "opened": it is brought back
// from the background, for days on end, and so never looked. Here it looks
// whenever it comes back to the foreground, and every hour while it stays
// there. When a new version has been fetched it waits — nothing reloads
// under the user's hands — and the app says so, with a button.

import { useCallback, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

const CHECK_EVERY_MS = 60 * 60 * 1000

let registration: ServiceWorkerRegistration | undefined
let scriptUrl = ''

/** Ask the server whether the service worker changed. False when it could not be asked. */
async function lookForUpdate(): Promise<boolean> {
  if (!registration || !navigator.onLine) return false
  if (registration.installing) return true
  try {
    // Reach the server first. Behind an expired sign-in this is answered
    // with a login page; letting the browser "update" to that would be an
    // error for it to chew on.
    const response = await fetch(scriptUrl, { cache: 'no-store' })
    if (!response.ok || !(response.headers.get('content-type') ?? '').includes('javascript')) return false
    await registration.update()
    return true
  } catch {
    return false
  }
}

function watch(url: string, reg: ServiceWorkerRegistration): void {
  if (registration) return
  registration = reg
  scriptUrl = url
  window.setInterval(lookForUpdate, CHECK_EVERY_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') lookForUpdate()
  })
  window.addEventListener('online', lookForUpdate)
}

export type UpdateCheck = 'latest' | 'found' | 'failed'

export interface AppUpdate {
  /** A newer version has been fetched and is ready to switch to */
  available: boolean
  /** Switch to it: reloads the page */
  apply: () => void
  /** `apply` was called; the reload is on its way */
  applying: boolean
  /** Look now, on request */
  check: () => Promise<UpdateCheck>
}

/** Call once, at the top of the app. */
export function useAppUpdate(): AppUpdate {
  const {
    needRefresh: [available],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(url, reg) {
      if (reg) watch(url, reg)
    },
  })
  const [applying, setApplying] = useState(false)

  const apply = useCallback(() => {
    if (applying) return
    setApplying(true)

    // The page has to be loaded again, by the new service worker. The
    // library reloads only a page that was already under a service worker
    // when it was opened — not one in the session that installed the app —
    // so the reload is done here, when the new worker takes over. And if
    // that is never heard of, a reload still shows whatever is current.
    let reloaded = false
    const reload = () => {
      if (reloaded) return
      reloaded = true
      window.location.reload()
    }
    navigator.serviceWorker?.addEventListener('controllerchange', reload, { once: true })
    window.setTimeout(reload, 4000)

    updateServiceWorker(true)
  }, [applying, updateServiceWorker])

  const check = useCallback(async (): Promise<UpdateCheck> => {
    if (!(await lookForUpdate())) return 'failed'
    return registration?.installing || registration?.waiting ? 'found' : 'latest'
  }, [])

  return { available, apply, applying, check }
}
