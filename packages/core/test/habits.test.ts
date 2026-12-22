import { describe, expect, it } from 'vitest'
import { InvalidError, describeHabitDays, idTail, isHabitDue, type HabitDoc } from '../src'
import { dump, newBujo } from './helpers'

// 2026-12-21 is a Monday
const MON = '2026-12-21'

describe('habits', () => {
  it('starts a habit for every day by default, or for given weekdays', async () => {
    const { bujo } = newBujo()
    const daily = await bujo.addHabit('Read 20 pages', { start: MON })
    const gym = await bujo.addHabit('  Gym  ', { start: MON, days: [5, 1, 3, 3] })

    expect(daily).toMatchObject({ type: 'habit', body: 'Read 20 pages', days: [1, 2, 3, 4, 5, 6, 7], start: MON })
    expect(daily._id).toMatch(/^habit:\d+:[0-9a-z]{6}$/)
    expect(gym).toMatchObject({ body: 'Gym', days: [1, 3, 5] })
    expect((await bujo.getHabits()).map((h) => h.body)).toEqual(['Read 20 pages', 'Gym'])
  })

  it('refuses a habit with no text, no days or a bad date', async () => {
    const { bujo } = newBujo()
    await expect(bujo.addHabit('  ', { start: MON })).rejects.toBeInstanceOf(InvalidError)
    await expect(bujo.addHabit('x', { start: MON, days: [] })).rejects.toThrow(/at least one day/)
    await expect(bujo.addHabit('x', { start: MON, days: [0, 8] })).rejects.toBeInstanceOf(InvalidError)
    await expect(bujo.addHabit('x', { start: '2026-12' })).rejects.toThrow(/Invalid date/)
  })

  it('is due on its weekdays, from its first day to its last', async () => {
    const { bujo } = newBujo()
    const gym = await bujo.addHabit('Gym', { start: MON, days: [1, 3, 5] })
    expect(isHabitDue(gym, MON)).toBe(true)
    expect(isHabitDue(gym, '2026-12-22')).toBe(false) // Tuesday
    expect(isHabitDue(gym, '2026-12-23')).toBe(true)
    expect(isHabitDue(gym, '2026-12-14')).toBe(false) // a Monday, before it started

    const stopped = await bujo.updateHabit(gym, { end: '2026-12-23' })
    expect(isHabitDue(stopped, '2026-12-23')).toBe(true)
    expect(isHabitDue(stopped, '2026-12-25')).toBe(false)
    const resumed = await bujo.updateHabit(stopped, { end: null })
    expect(resumed.end).toBeUndefined()
    expect(isHabitDue(resumed, '2026-12-25')).toBe(true)
  })

  it('records the days a habit was done, one document per day', async () => {
    const { db, bujo } = newBujo()
    const read = await bujo.addHabit('Read', { start: MON })
    const gym = await bujo.addHabit('Gym', { start: MON })

    await bujo.setHabitDone(read, MON, true)
    await bujo.setHabitDone(read, '2026-12-22', true)
    await bujo.setHabitDone(gym, '2026-12-22', true)
    // Twice is once
    await bujo.setHabitDone(read, MON, true)

    const week = await bujo.getHabitChecks(MON, '2026-12-27')
    expect(week.map((c) => [c.date, c.habit === idTail(read._id) ? 'read' : 'gym']).sort()).toEqual([
      ['2026-12-21', 'read'],
      ['2026-12-22', 'gym'],
      ['2026-12-22', 'read'],
    ])
    expect(await bujo.getHabitChecks('2026-12-22', '2026-12-22')).toHaveLength(2)
    expect(await bujo.getHabitChecks('2026-12-23', '2026-12-31')).toEqual([])

    // Taking it back, twice
    await bujo.setHabitDone(read, MON, false)
    await bujo.setHabitDone(read, MON, false)
    expect(await bujo.getHabitChecks(MON, MON)).toEqual([])
    // And done again after that
    await bujo.setHabitDone(read, MON, true)
    expect(await bujo.getHabitChecks(MON, MON)).toHaveLength(1)

    // Habits are not entries: no view of the journal sees them
    expect((await dump(db)).entries).toEqual([])
    expect(await bujo.getAllEntries()).toEqual([])
    expect(await bujo.getOverdueTasks('2027-01-15')).toEqual([])
    expect(await bujo.getEntriesForDateRange(MON, '2026-12-27')).toEqual([])
  })

  it('changes the text and days of a habit from a stale copy', async () => {
    const { bujo } = newBujo()
    const habit = await bujo.addHabit('Gym', { start: MON })
    await bujo.updateHabit(habit, { body: 'Gym or run' })
    // `habit` is now a revision behind
    const updated = await bujo.updateHabit(habit, { days: [1, 3, 5] })
    expect(updated).toMatchObject({ body: 'Gym or run', days: [1, 3, 5] })
    await expect(bujo.updateHabit(habit, { body: ' ' })).rejects.toBeInstanceOf(InvalidError)
  })

  it('deletes a habit with its days, and leaves the others alone', async () => {
    const { bujo } = newBujo()
    const read = await bujo.addHabit('Read', { start: MON })
    const gym = await bujo.addHabit('Gym', { start: MON })
    await bujo.setHabitDone(read, MON, true)
    await bujo.setHabitDone(gym, MON, true)

    await bujo.deleteHabit(read)
    expect((await bujo.getHabits()).map((h) => h.body)).toEqual(['Gym'])
    const left = await bujo.getHabitChecks('2026-01-01', '2027-12-31')
    expect(left.map((c) => c.habit)).toEqual([idTail(gym._id)])
    await expect(bujo.updateHabit(read as HabitDoc, { body: 'x' })).rejects.toThrow(/no longer exists/)
  })

  it('says which days in words', () => {
    expect(describeHabitDays([1, 2, 3, 4, 5, 6, 7])).toBe('Every day')
    expect(describeHabitDays([5, 4, 3, 2, 1])).toBe('Weekdays')
    expect(describeHabitDays([6, 7])).toBe('Weekends')
    expect(describeHabitDays([1, 3, 5])).toBe('Mon, Wed, Fri')
  })
})
