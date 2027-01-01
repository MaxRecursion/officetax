export type Mode = 'car' | 'bike' | 'cab' | 'transit' | 'walk'

export interface Job {
  monthly: number
  bonus: number
  officeDays: number
  weeks: number
  distance: number
  minutes: number
  mode: Mode
  fuelPrice: number
  mileage: number
  fare: number
  parking: number
  food: number
  other: number
}

export interface Scenario {
  current: Job
  offer: Job
  timeValue: number
  hoursPerDay: number
}

const job: Job = {
  monthly: 200000, bonus: 0, officeDays: 0, weeks: 46, distance: 30, minutes: 90,
  mode: 'cab', fuelPrice: 105, mileage: 15, fare: 500, parking: 0, food: 0, other: 0,
}

export const DEFAULTS: Scenario = {
  current: job,
  offer: { ...job, monthly: 215000, officeDays: 3 },
  timeValue: 600,
  hoursPerDay: 8,
}

/** Upper bounds for every numeric field; the lower bound is 0 (1 for hoursPerDay). */
export const LIMITS: Record<Exclude<keyof Job, 'mode'>, number> & { timeValue: number; hoursPerDay: number } = {
  monthly: 1e8, bonus: 1e9, officeDays: 5, weeks: 52, distance: 1000, minutes: 960,
  fuelPrice: 1000, mileage: 200, fare: 1e5, parking: 1e5, food: 1e5, other: 1e5,
  timeValue: 1e5, hoursPerDay: 24,
}

export const usesFuel = (m: Mode) => m === 'car' || m === 'bike'
export const usesFare = (m: Mode) => m === 'cab' || m === 'transit'

const WORKDAYS_PER_WEEK = 5

export function dailyTransport(j: Job) {
  if (usesFuel(j.mode)) return j.mileage > 0 ? (j.distance / j.mileage) * j.fuelPrice : 0
  return usesFare(j.mode) ? j.fare : 0
}

/** Yearly figures for one job. Nothing here puts a price on time. */
export function jobYear(j: Job, hoursPerDay: number) {
  const officeDays = j.officeDays * j.weeks
  const income = j.monthly * 12 + j.bonus
  const costs = officeDays * (dailyTransport(j) + j.parking + j.food + j.other)
  const commuteHours = (officeDays * j.minutes) / 60
  const disposable = income - costs
  const totalHours = WORKDAYS_PER_WEEK * j.weeks * hoursPerDay + commuteHours
  return {
    income,
    costs,
    disposable,
    commuteHours,
    workdaysLost: hoursPerDay > 0 ? commuteHours / hoursPerDay : 0,
    /** Cash kept per hour worked or commuted. Uses real hours, never the value-of-time rate. */
    hourly: totalHours > 0 ? disposable / totalHours : null,
  }
}

function outcome(s: Scenario, annual: number) {
  const breakEven = Math.max(0, s.offer.monthly - annual / 12)
  const hike = breakEven - s.current.monthly
  return {
    annual,
    monthly: annual / 12,
    fiveYear: annual * 5,
    breakEven,
    breakEvenHike: hike,
    breakEvenPct: s.current.monthly > 0 ? (hike / s.current.monthly) * 100 : null,
  }
}

export function compare(s: Scenario) {
  const current = jobYear(s.current, s.hoursPerDay)
  const offer = jobYear(s.offer, s.hoursPerDay)
  const extraHours = offer.commuteHours - current.commuteHours
  const cashAnnual = offer.disposable - current.disposable
  const timeCost = extraHours * s.timeValue
  return {
    current,
    offer,
    hike: s.offer.monthly - s.current.monthly,
    bonusDiff: s.offer.bonus - s.current.bonus,
    extraIncome: offer.income - current.income,
    extraCosts: offer.costs - current.costs,
    extraHours,
    /** Subjective, annual. Subtracted once, and only from `timed`. */
    timeCost,
    cash: outcome(s, cashAnnual),
    timed: outcome(s, cashAnnual - timeCost),
  }
}

export type Comparison = ReturnType<typeof compare>

export const atDays = (s: Scenario, officeDays: number): Scenario => ({ ...s, offer: { ...s.offer, officeDays } })

export const byAttendance = (s: Scenario) => [0, 1, 2, 3, 4, 5].map((d) => compare(atDays(s, d)))
