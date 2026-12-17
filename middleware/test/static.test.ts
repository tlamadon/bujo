import { describe, expect, it } from 'vitest'
import { IMMUTABLE, REVALIDATE, cacheControlFor } from '../src/static'

describe('how long the app\'s files may be kept', () => {
  it('never lets the service worker, the page or the manifest be kept', () => {
    // A kept `sw.js` is a new version nobody is told about.
    for (const path of [
      '/sw.js',
      './public/sw.js',
      '/workbox-8c29f6e4.js',
      '/index.html',
      './public/index.html',
      '/manifest.webmanifest',
      '/favicon.svg',
      '/apple-touch-icon.png',
    ]) {
      expect(cacheControlFor(path), path).toBe(REVALIDATE)
    }
  })

  it('keeps what the build names by its contents', () => {
    for (const path of ['/assets/index-CW7C7Vr2.js', './public/assets/index-CB_N8x4J.css', 'public/assets/a.js']) {
      expect(cacheControlFor(path), path).toBe(IMMUTABLE)
    }
  })

  it('does not take a deeper or look-alike path for a built asset', () => {
    expect(cacheControlFor('/assets/')).toBe(REVALIDATE)
    expect(cacheControlFor('/assets/nested/file.js')).toBe(REVALIDATE)
    expect(cacheControlFor('/my-assets/file.js')).toBe(REVALIDATE)
  })
})
