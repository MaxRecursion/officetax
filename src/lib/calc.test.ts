import { describe, expect, it } from 'vitest'
import { atDays, byAttendance, compare, dailyTransport, DEFAULTS, type Scenario } from './calc'
import { inr, verdict, verdictText } from './format'
import { parseScenario } from './store'

const edit = (current: Partial<Scenario['current']>, offer: Partial<Scenario['offer']>, rest: Partial<Scenario> = {}): Scenario => ({
  ...DEFAULTS, ...rest, current: { ...DEFAULTS.current, ...current }, offer: { ...DEFAULTS.offer, ...offer },
})

describe('default example', () => {
  const c = compare(DEFAULTS)
  it('matches the specified figures', () => {
    expect(c.extraIncome).toBe(180000)
    expect(c.extraCosts).toBe(69000)
    expect(c.extraHours).toBe(207)
    expect(c.cash.monthly).toBe(9250)
    expect(c.timed.monthly).toBe(-1100)
    expect(c.timed.breakEvenHike).toBe(16100)
  })
  it('derives the remaining figures', () => {
    expect(c.timed.breakEven).toBe(216100)
    expect(c.timed.breakEvenPct).toBeCloseTo(8.05)
    expect(c.cash.breakEvenHike).toBe(5750)
    expect(c.offer.workdaysLost).toBeCloseTo(25.875)
    expect(c.current.hourly).toBeCloseTo(2400000 / 1840)
    expect(c.offer.hourly).toBeCloseTo(2511000 / 2047)
    expect(c.cash.fiveYear).toBe(555000)
    expect(c.timed.fiveYear).toBe(-66000)
  })
  it('writes the verdict', () => {
    expect(verdictText(verdict(c))).toBe('Your ₹15,000 hike is effectively worth ₹9,250 in cash.')
  })
})

describe('edge cases', () => {
  it('zero commute: the hike is worth its face value', () => {
    const c = compare(atDays(DEFAULTS, 0))
    expect([c.extraCosts, c.extraHours, c.timeCost]).toEqual([0, 0, 0])
    expect(c.cash.monthly).toBe(15000)
    expect(c.timed.monthly).toBe(15000)
    expect(c.timed.breakEvenHike).toBe(0)
  })
  it('identical jobs: no difference and no required hike', () => {
    const c = compare({ ...DEFAULTS, current: DEFAULTS.offer })
    for (const o of [c.cash, c.timed]) {
      expect([o.annual, o.fiveYear, o.breakEvenHike, o.breakEvenPct]).toEqual([0, 0, 0, 0])
    }
    expect(verdictText(verdict(c))).toBe('Both jobs leave you with exactly the same cash.')
  })
  it('negative gains: costs exceed the hike', () => {
    const c = compare(edit({}, { monthly: 203000 }))
    expect(c.cash.monthly).toBe(-2750)
    expect(c.timed.monthly).toBe(-13100)
    expect(verdictText(verdict(c))).toContain('₹2,750 a month short')
  })
  it('a pay cut can still win when it removes a commute', () => {
    const c = compare(edit({ officeDays: 5 }, { monthly: 195000, officeDays: 0 }))
    expect(c.cash.monthly).toBeCloseTo(-5000 + (5 * 46 * 500) / 12)
    expect(c.timed.monthly).toBeGreaterThan(c.cash.monthly)
    expect(c.timed.breakEvenHike).toBeLessThan(0)
  })
  it('handles zero salary, weeks and mileage without NaN or Infinity', () => {
    const c = compare(edit({ monthly: 0, weeks: 0 }, { mode: 'car', mileage: 0 }))
    expect(c.cash.breakEvenPct).toBeNull()
    expect(c.current.hourly).toBeNull()
    expect(c.extraCosts).toBe(0)
  })
})

describe('no double counting', () => {
  it('value of time never changes a cash figure or hourly earnings', () => {
    const a = compare(DEFAULTS)
    const b = compare({ ...DEFAULTS, timeValue: 5000 })
    expect(b.cash).toEqual(a.cash)
    expect(b.offer).toEqual(a.offer)
    expect(a.cash.annual - a.timed.annual).toBe(a.timeCost)
  })
  it('uses fuel or fare, never both', () => {
    const o = DEFAULTS.offer
    expect(dailyTransport({ ...o, mode: 'car', distance: 30, mileage: 15, fuelPrice: 100 })).toBe(200)
    expect(dailyTransport({ ...o, mode: 'transit' })).toBe(500)
    expect(dailyTransport({ ...o, mode: 'walk' })).toBe(0)
  })
  it('counts every daily cost and the bonus once', () => {
    const c = compare(edit({}, { parking: 50, food: 120, other: 30, bonus: 60000 }))
    expect(c.extraCosts).toBe(138 * 700)
    expect(c.cash.annual).toBe(180000 + 60000 - 138 * 700)
  })
})

it('break-even salary really breaks even at every attendance level', () => {
  byAttendance(DEFAULTS).forEach((c, d) => {
    const s = atDays(DEFAULTS, d)
    expect(compare({ ...s, offer: { ...s.offer, monthly: c.timed.breakEven } }).timed.annual).toBeCloseTo(0)
    expect(compare({ ...s, offer: { ...s.offer, monthly: c.cash.breakEven } }).cash.annual).toBeCloseTo(0)
  })
})

it('formats Indian currency and repairs stored data', () => {
  expect(inr(1234567)).toBe('₹12,34,567')
  expect(inr(-1100)).toBe('−₹1,100')
  expect(inr(-0.2)).toBe('₹0')
  expect(parseScenario(null)).toEqual(DEFAULTS)
  const p = parseScenario({ offer: { officeDays: 99, monthly: 'x', mode: 'rocket' }, hoursPerDay: 0 })
  expect([p.offer.officeDays, p.offer.monthly, p.offer.mode, p.hoursPerDay]).toEqual([5, 215000, 'cab', 1])
})
