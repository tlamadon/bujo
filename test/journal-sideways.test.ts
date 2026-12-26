/**
 * The journal's page moves up and down only.
 *
 * On an iPhone the page could be dragged sideways, half off the screen. The
 * date field that lies invisibly over the calendar icon takes, on iOS, a
 * width of its own — far wider than the icon — and so made the page wider
 * than the screen. That width cannot be seen from here; what is held to is
 * what keeps it from counting: the icon clips the field, and the page does
 * not scroll sideways whatever is in it.
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const css = readFileSync(join(root, 'src', 'journal', 'Journal.css'), 'utf8')

/** The declarations of the first rule with exactly this selector */
function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`)
  expect(start, `no rule for ${selector}`).toBeGreaterThanOrEqual(0)
  return css.slice(start, css.indexOf('}', start))
}

describe('the journal page', () => {
  it('clips the invisible date field to its icon', () => {
    expect(rule('.journal-date-picker')).toContain('overflow: hidden;')
    const field = rule('.journal-date-picker input')
    expect(field).toContain('min-width: 0;')
    expect(field).toContain('max-width: 100%;')
  })

  it('does not scroll sideways', () => {
    expect(rule('.journal-live .mp-scroll')).toContain('overflow-x: hidden;')
  })
})
