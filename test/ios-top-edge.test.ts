/**
 * The band at the top edge for an iPhone's home-screen app.
 *
 * What it is for cannot be seen here — the blur it stops is the system's, on
 * a device — so what is held to is what is reported to make it count: a real
 * element, there from the first frame, fixed at the top edge across the page,
 * tall enough, with a colour; and shown only in a home-screen app on iOS,
 * where it covers nothing.
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(join(root, 'index.html'), 'utf8')
const css = readFileSync(join(root, 'src', 'index.css'), 'utf8')

describe('the iOS top-edge band', () => {
  it('is in the page itself, before the app, and says nothing', () => {
    const body = html.slice(html.indexOf('<body>'))
    const band = body.indexOf('<div class="ios-top-edge" aria-hidden="true"></div>')
    expect(band, 'no band in index.html').toBeGreaterThan(0)
    expect(band, 'the band comes after the app').toBeLessThan(body.indexOf('<div id="root">'))
  })

  it('is not undone by a translucent status bar', () => {
    // With this tag the blur stays whatever is at the top edge.
    const tags = html.replace(/<!--[\s\S]*?-->/g, '')
    expect(tags).not.toContain('apple-mobile-web-app-status-bar-style')
  })

  it('is shown only in a home-screen app on iOS, fixed at the top edge', () => {
    // Hidden, unless both hold.
    expect(css).toMatch(/\n\.ios-top-edge \{\n {2}display: none;\n\}/)
    const start = css.indexOf(
      '@media (display-mode: standalone) {\n  @supports (-webkit-touch-callout: none) {\n    .ios-top-edge {',
    )
    expect(start, 'the rule is not inside both conditions').toBeGreaterThan(0)
    const rule = css.slice(start, css.indexOf('}', start))
    for (const line of [
      'display: block;',
      'position: fixed;',
      'top: 0;',
      'left: 0;',
      'right: 0;',
      // More than the ten pixels it takes to count, whatever the status bar's height.
      'height: max(12px, env(safe-area-inset-top, 0px));',
      'background-color: var(--bg);',
      // A colour to be read, painted nowhere: it cannot cover the page.
      'background-clip: text;',
      'pointer-events: none;',
    ]) {
      expect(rule, `the band's rule lacks: ${line}`).toContain(line)
    }
  })
})
