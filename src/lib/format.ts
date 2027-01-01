import type { Comparison } from './calc'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export const inr = (n: number) => rupees.format(Math.round(n) || 0).replace('-', '−')
export const signed = (n: number) => (Math.round(n) > 0 ? '+' : '') + inr(n)
export const num = (n: number, digits = 0) =>
  (Number(n.toFixed(digits)) || 0).toLocaleString('en-IN', { maximumFractionDigits: digits }).replace('-', '−')
export const signedNum = (n: number, digits = 0) => (Number(n.toFixed(digits)) > 0 ? '+' : '') + num(n, digits)

export function inrShort(n: number) {
  const a = Math.abs(n)
  const [div, unit] = a >= 1e7 ? [1e7, 'Cr'] : a >= 1e5 ? [1e5, 'L'] : a >= 1e3 ? [1e3, 'K'] : [1, '']
  return `${n < 0 ? '−' : ''}₹${num(a / div, 2)}${unit}`
}

/** Headline in three parts so the key figure can be styled and animated. */
export interface Verdict { before: string; figure: number | string; after: string }

export function verdict(c: Comparison): Verdict {
  const hike = Math.round(c.hike)
  const cash = Math.round(c.cash.monthly)
  const figure = Math.abs(cash)
  if (hike === 0) {
    if (cash === 0) return { before: 'Both jobs leave you with ', figure: 'exactly the same', after: ' cash.' }
    return { before: 'The same salary leaves you ', figure, after: ` a month ${cash > 0 ? 'better' : 'worse'} off in cash.` }
  }
  if (hike > 0) {
    const before = `Your ${inr(hike)} hike `
    if (cash > 0) return { before: before + 'is effectively worth ', figure, after: ' in cash.' }
    if (cash < 0) return { before: before + 'leaves you ', figure, after: ' a month short in cash.' }
    return { before: before + 'is ', figure: 'worth nothing', after: ' in cash.' }
  }
  const before = `Your ${inr(-hike)} pay cut `
  if (cash > 0) return { before: before + 'still leaves you ', figure, after: ' a month better off in cash.' }
  if (cash < 0) return { before: before + 'effectively costs you ', figure, after: ' a month in cash.' }
  return { before: before + 'costs you ', figure: 'nothing', after: ' in cash.' }
}

export function timeVerdict(c: Comparison, timeValue: number): Verdict {
  const m = Math.round(c.timed.monthly)
  const before = `Value your time at ${inr(timeValue)} an hour and you `
  if (m === 0) return { before, figure: 'break even', after: ' exactly.' }
  return { before: before + 'come out ', figure: Math.abs(m), after: ` a month ${m > 0 ? 'ahead' : 'behind'}.` }
}

export const verdictText = (v: Verdict) => v.before + (typeof v.figure === 'number' ? inr(v.figure) : v.figure) + v.after
