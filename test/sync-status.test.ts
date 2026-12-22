/**
 * What the sync indicator says while a request is failing.
 *
 * A request that fails and is retried by PouchDB — as the first ones often do
 * when the app is opened — is syncing, not an error, until it has kept
 * failing for a while. What PouchDB has given up on, and what the server
 * refuses, is said at once.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SyncEvent } from '../src/db'
import type { SyncStatus } from '../src/syncStatus'

let emit: (event: SyncEvent) => void

vi.mock('../src/db', () => ({
  subscribeSync: (listener: (event: SyncEvent) => void) => {
    emit = listener
    return () => {}
  },
  restartSync: vi.fn(),
}))

// The hook, without React: subscribe (which starts the store) and read.
vi.mock('react', () => ({
  useSyncExternalStore: (subscribe: (onChange: () => void) => () => void, get: () => unknown) => {
    subscribe(() => {})
    return get()
  },
}))

let status: () => SyncStatus

beforeEach(async () => {
  vi.useFakeTimers()
  vi.resetModules()
  vi.stubGlobal('__APP_VERSION__', 'test')
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' })
  vi.stubGlobal('window', {
    location: { origin: 'https://bujo.test' },
    addEventListener: () => {},
    setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    setInterval: (run: () => void, ms: number) => setInterval(run, ms),
  })
  // The server is there and answers as CouchDB does
  vi.stubGlobal('fetch', async () => ({
    ok: true,
    status: 200,
    redirected: false,
    url: 'https://bujo.test/couchdb/bujo',
    headers: { get: () => 'application/json' },
  }))
  const { useSyncStatus } = await import('../src/syncStatus')
  status = useSyncStatus
  status()
  await vi.advanceTimersByTimeAsync(0)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const networkError = new TypeError('Load failed')

describe('a request that fails and is retried', () => {
  it('is syncing, and then synced, when the retry goes through', async () => {
    emit({ type: 'active', direction: 'pull' })
    emit({ type: 'problem', direction: 'pull', error: networkError, fatal: false })
    expect(status().state).toBe('syncing')
    expect(status().problem).toBeUndefined()

    await vi.advanceTimersByTimeAsync(3_000)
    expect(status().state).toBe('syncing')

    emit({ type: 'active', direction: 'pull' })
    emit({ type: 'idle', direction: 'pull' })
    emit({ type: 'idle', direction: 'push' })
    expect(status().state).toBe('synced')

    // …and the time it was given does not come back to say otherwise
    await vi.advanceTimersByTimeAsync(60_000)
    expect(status().state).toBe('synced')
  })

  it('is an error once it has kept failing for twenty seconds, with nothing else happening', async () => {
    emit({ type: 'problem', direction: 'push', error: networkError, fatal: false })
    await vi.advanceTimersByTimeAsync(19_000)
    expect(status().state).toBe('syncing')

    await vi.advanceTimersByTimeAsync(1_000)
    expect(status().state).toBe('error')
    expect(status().problem?.summary).toContain('A sync request failed')
  })

  it('is not given more time by each new failed attempt', async () => {
    for (let i = 0; i < 5; i++) {
      emit({ type: 'problem', direction: 'pull', error: networkError, fatal: false })
      await vi.advanceTimersByTimeAsync(5_000)
    }
    expect(status().state).toBe('error')
  })

  it('starts from nothing again after a success', async () => {
    emit({ type: 'problem', direction: 'pull', error: networkError, fatal: false })
    await vi.advanceTimersByTimeAsync(15_000)
    emit({ type: 'idle', direction: 'pull' })
    emit({ type: 'idle', direction: 'push' })

    emit({ type: 'problem', direction: 'pull', error: networkError, fatal: false })
    await vi.advanceTimersByTimeAsync(15_000)
    expect(status().state).toBe('syncing')
  })
})

describe('what is said at once', () => {
  it('a replication PouchDB has given up on', () => {
    emit({ type: 'problem', direction: 'push', error: { status: 500, name: 'internal_server_error' }, fatal: true })
    expect(status().state).toBe('error')
  })

  it('a server that refuses this browser', () => {
    emit({ type: 'problem', direction: 'push', error: { status: 403, name: 'forbidden' }, fatal: true })
    expect(status().state).toBe('denied')
  })

  it('a refusal, even while it is being retried', () => {
    emit({ type: 'problem', direction: 'push', error: { status: 401, name: 'unauthorized' }, fatal: false })
    expect(status().state).toBe('denied')
  })
})
