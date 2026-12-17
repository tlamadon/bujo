// How long the app's files may be kept by a browser, or by a cache between
// the server and it (Cloudflare, in the usual deployment).
//
// Sent with no instruction at all, a file is kept for as long as each cache
// sees fit: Cloudflare keeps a `.js` file for hours. For `sw.js` that means a
// new version of the app is not seen until its copy runs out, however often
// the app asks whether there is one.

/** Must be asked for again every time: what says which version the app is. */
export const REVALIDATE = 'no-cache'

/** May be kept for good: the file's name changes whenever its contents do. */
export const IMMUTABLE = 'public, max-age=31536000, immutable'

/**
 * The Cache-Control for a file of the built app, given its path (as a URL
 * path or a path on disk). Only what the build puts under `assets/`, with a
 * hash of the contents in the name, is kept; the service worker, the page,
 * the manifest and the icons are always asked for again.
 */
export function cacheControlFor(path: string): string {
  return /(^|\/)assets\/[^/]+$/.test(path) ? IMMUTABLE : REVALIDATE
}
