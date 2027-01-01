import type { Comparison, Scenario } from './calc'
import { inr, num, timeVerdict, verdict, type Verdict } from './format'

export const CARD = { w: 1080, h: 1350 }
const FONT = '"Anek Latin Variable", system-ui, sans-serif'

export async function drawCard(canvas: HTMLCanvasElement, s: Scenario, c: Comparison, showSalary: boolean) {
  await Promise.all([400, 600].map((w) => document.fonts.load(`${w} 40px "Anek Latin Variable"`, '₹0A'))).catch(() => {})
  const ctx = canvas.getContext('2d')!
  canvas.width = CARD.w
  canvas.height = CARD.h
  const css = getComputedStyle(document.documentElement)
  const v = (n: string) => css.getPropertyValue(n).trim()
  const [ink, muted, cash, time, timeInk, line] = ['--ink', '--muted', '--cash', '--time', '--time-ink', '--line'].map(v) as [string, string, string, string, string, string]
  const M = 84, W = CARD.w - M * 2

  ctx.fillStyle = v('--bg')
  ctx.fillRect(0, 0, CARD.w, CARD.h)
  const glow = (x: number, y: number, r: number, colour: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    ctx.fillStyle = colour // the canvas normalises any CSS colour to rgba(r, g, b, a)
    g.addColorStop(0, colour)
    g.addColorStop(1, String(ctx.fillStyle).replace(/[\d.]+\)$/, '0)')) // same hue at zero alpha, so the fade does not turn grey
    ctx.fillStyle = g
    ctx.fillRect(0, 0, CARD.w, CARD.h)
  }
  glow(60, 160, 900, v('--glow-a'))
  glow(1000, 1320, 800, v('--glow-b'))

  const text = (str: string, x: number, y: number, size: number, colour = ink, weight = 400, align: CanvasTextAlign = 'left') => {
    ctx.font = `${weight} ${size}px ${FONT}`
    ctx.fillStyle = colour
    ctx.textAlign = align
    ctx.fillText(str, x, y)
  }
  /** Wraps the three-part verdict, keeping the key figure coloured. Returns the next baseline. */
  const para = (p: Verdict, y: number, size: number, colour: string, weight: number) => {
    const figure = typeof p.figure === 'number' ? inr(p.figure) : p.figure
    const words = [[p.before, ink], [figure, colour], [p.after, ink]].flatMap(([t, col]) => t!.split(/(?<= )/).map((w) => [w, col!] as const))
    ctx.font = `${weight} ${size}px ${FONT}`
    ctx.textAlign = 'left'
    let x = M
    words.forEach(([w, col], i) => {
      // Punctuation that follows the figure must not be orphaned on a new line.
      const next = w.endsWith(' ') ? '' : (words[i + 1]?.[0] ?? '')
      if (x > M && x + ctx.measureText((w + next).trimEnd()).width > M + W) { x = M; y += size * 1.1 }
      ctx.fillStyle = col
      ctx.fillText(w, x, y)
      x += ctx.measureText(w).width
    })
    return y + size * 1.1
  }
  const mine = (p: Verdict): Verdict => ({ ...p, before: p.before.replace('Your', 'My').replace('leaves you', 'leaves me').replace('costs you', 'costs me').replace('leave you', 'leave me') })

  text('OfficeTax', M, 128, 46, ink, 600)
  text('Is your salary hike worth the commute?', CARD.w - M, 126, 32, muted, 400, 'right')

  let y = para(mine(verdict(c)), 296, 94, cash, 600)
  const t = timeVerdict(c, s.timeValue)
  y = para({ ...t, before: t.before.replace('Value your time', 'Valuing my time').replace(' and you', ', I') }, y + 18, 46, timeInk, 400)

  // Bars: hike, cash, time-adjusted on one scale.
  const rows = [[c.hike < 0 ? 'Pay cut' : 'Hike', c.hike, muted], ['In cash', c.cash.monthly, cash], ['After time', c.timed.monthly, time]] as const
  const lo = Math.min(0, ...rows.map((r) => r[1])), span = Math.max(0, ...rows.map((r) => r[1])) - lo || 1
  const bx = M + 190, bw = W - 190 - 190
  const top = Math.max(y + 30, 800)
  rows.forEach(([label, value, colour], i) => {
    const ry = top + i * 76
    text(label, M, ry + 31, 34, muted)
    const a = bx + ((Math.min(0, value) - lo) / span) * bw
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.roundRect(a, ry, Math.max((Math.abs(value) / span) * bw, 4), 42, 8)
    ctx.fill()
    text(inr(value), CARD.w - M, ry + 33, 38, ink, 600, 'right')
  })
  ctx.fillStyle = muted
  ctx.fillRect(bx + (-lo / span) * bw - 1, top - 14, 2, 76 * 3 - 6)

  const sy = 1142
  ctx.fillStyle = line
  ctx.fillRect(M, sy - 62, W, 2)
  const facts = [
    [num(s.offer.officeDays), s.offer.officeDays === 1 ? 'office day a week' : 'office days a week'],
    [num(c.offer.commuteHours), 'hours commuting a year'],
    [num(c.offer.workdaysLost, 1), 'working days of travel'],
  ]
  facts.forEach(([n, label], i) => {
    const fx = M + (W / 3) * i
    text(n!, fx, sy + 24, 66, ink, 600)
    text(label!, fx, sy + 66, 27, muted)
  })
  text(
    showSalary ? `Monthly take-home ${inr(s.current.monthly)} to ${inr(s.offer.monthly)}` : 'Monthly estimate from my own inputs',
    M, CARD.h - 66, 30, showSalary ? ink : muted,
  )
}
