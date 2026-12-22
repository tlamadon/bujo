import { describe, expect, it } from 'vitest'
import { UNSCHEDULED, parseQuickEntry } from '../src'

// A Monday, in ISO week 2026-W52
const TODAY = '2026-12-21'
const read = (text: string) => parseQuickEntry(text, TODAY)

describe('reading a date off the end of a new entry', () => {
  it('reads the common ways of naming a day', () => {
    expect(read('Call the bank tomorrow')).toEqual({ body: 'Call the bank', date: '2026-12-22', time: null })
    expect(read('Call the bank today').date).toBe(TODAY)
    expect(read('Dentist fri').date).toBe('2026-12-25')
    expect(read('Dentist on Friday')).toEqual({ body: 'Dentist', date: '2026-12-25', time: null })
    // A weekday is the next one, never today
    expect(read('Standup mon').date).toBe('2026-12-28')
    expect(read('Standup next mon').date).toBe('2026-12-28')
    expect(read('Lunch next wed').date).toBe('2026-12-30')
    expect(read('Pay rent in 3 days').date).toBe('2026-12-24')
    expect(read('Follow up in 2 weeks').date).toBe('2027-01-04')
    expect(read('Follow up +3d').date).toBe('2026-12-24')
    expect(read('Flight 2027-01-15').date).toBe('2027-01-15')
  })

  it('reads a day of a month, this year or the next', () => {
    expect(read('Party dec 31').date).toBe('2026-12-31')
    expect(read('Party 31 dec').date).toBe('2026-12-31')
    expect(read('Taxes April 15th').date).toBe('2027-04-15')
    // Already past this year
    expect(read('Birthday dec 20').date).toBe('2027-12-20')
    // No such day: left alone
    expect(read('Meet feb 30')).toEqual({ body: 'Meet feb 30', date: null, time: null })
  })

  it('reads a week, a month, or no date at all', () => {
    expect(read('Ship v2 this week')).toEqual({ body: 'Ship v2', date: '2026-W52', time: null })
    expect(read('Plan the trip next week').date).toBe('2026-W53')
    expect(read('Renew passport next month').date).toBe('2027-01')
    expect(read('Review budget this month').date).toBe('2026-12')
    expect(read('Budget 2027-02').date).toBe('2027-02')
    expect(read('Sprint 2027-w02').date).toBe('2027-W02')
    expect(read('Learn Rust someday').date).toBe(UNSCHEDULED)
    expect(read('Quarterly review in 2 months').date).toBe('2027-02')
  })
})

describe('reading a time', () => {
  it('reads 24h, am/pm and "14h30"', () => {
    expect(read('Dentist 14:30')).toEqual({ body: 'Dentist', date: null, time: '14:30' })
    expect(read('Dentist at 9:05').time).toBe('09:05')
    expect(read('Call at 2pm')).toEqual({ body: 'Call', date: null, time: '14:00' })
    expect(read('Call 2:30pm').time).toBe('14:30')
    expect(read('Call 2 pm')).toEqual({ body: 'Call', date: null, time: '14:00' })
    expect(read('Gym 12am').time).toBe('00:00')
    expect(read('Lunch 12pm').time).toBe('12:00')
    expect(read('Réunion 14h30').time).toBe('14:30')
    expect(read('Réunion 9h').time).toBe('09:00')
    expect(read('Not a time 25:00')).toEqual({ body: 'Not a time 25:00', date: null, time: null })
  })

  it('reads a date and a time together, in either order', () => {
    expect(read('Dentist fri 14:30')).toEqual({ body: 'Dentist', date: '2026-12-25', time: '14:30' })
    expect(read('Dentist 14:30 fri')).toEqual({ body: 'Dentist', date: '2026-12-25', time: '14:30' })
    expect(read('Dinner with Sam tomorrow at 8pm')).toEqual({ body: 'Dinner with Sam', date: '2026-12-22', time: '20:00' })
    expect(read('Call at 9am on dec 24')).toEqual({ body: 'Call', date: '2026-12-24', time: '09:00' })
  })
})

describe('what is left alone', () => {
  it('keeps trailing #tags, and reads in front of them', () => {
    expect(read('Dentist fri 14:30 #health')).toEqual({ body: 'Dentist #health', date: '2026-12-25', time: '14:30' })
    expect(read('Send invoice tomorrow #work #finance')).toEqual({
      body: 'Send invoice #work #finance',
      date: '2026-12-22',
      time: null,
    })
  })

  it('reads only the end of the text', () => {
    expect(read('Tomorrow never dies')).toEqual({ body: 'Tomorrow never dies', date: null, time: null })
    expect(read('Move the friday meeting to the big room').date).toBeNull()
    expect(read('Read chapter 12')).toEqual({ body: 'Read chapter 12', date: null, time: null })
    expect(read('Buy 2 tickets').date).toBeNull()
    expect(read('Version 2026').date).toBeNull()
  })

  it('needs something left to be the entry', () => {
    expect(read('tomorrow')).toEqual({ body: 'tomorrow', date: null, time: null })
    expect(read('next week')).toEqual({ body: 'next week', date: null, time: null })
    // The last word left is the entry, whatever it looks like
    expect(read('fri 14:30 #health')).toEqual({ body: 'fri #health', date: null, time: '14:30' })
    expect(read('   ')).toEqual({ body: '', date: null, time: null })
  })

  it('does not take a name or a stray word for a date', () => {
    // "tom" and "tod" are people; "now" and "none" are words
    expect(read('Call Tom').date).toBeNull()
    expect(read('Do it now').date).toBeNull()
    expect(read('Second to none').date).toBeNull()
    // Only the lead-in word goes with the date
    expect(read('Stand by fri').body).toBe('Stand')
  })
})
