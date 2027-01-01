import { useEffect, useRef, useState, type ReactNode } from 'react'
import { byAttendance, type Comparison, type Scenario } from '../lib/calc'
import { inr, inrShort, num, signed } from '../lib/format'
import { DaysRange, Ticker } from './ui'

const PAD = { l: 54, r: 24, t: 14, b: 10 }
const THUMB = 34

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e!.contentRect.width))
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function scale(values: number[]) {
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values)
  const raw = (hi - lo || 1000) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw)!
  const a = Math.floor(lo / step), b = Math.max(Math.ceil(hi / step), a + 1)
  return { min: a * step, max: b * step, ticks: Array.from({ length: b - a + 1 }, (_, i) => (a + i) * step) }
}

function Key({ colour, label, value, line }: { colour: string; label: string; value: ReactNode; line?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <span aria-hidden className={line ? 'w-3.5 -translate-y-1 border-t-2 border-dashed' : 'size-2.5 rounded-full'} style={line ? { borderColor: colour } : { background: colour }} />
      <dt className="text-muted">{label}</dt><dd className="font-semibold">{value}</dd>
    </div>
  )
}

interface FrameProps {
  title: string; values: number[]; height: number; active: number; onHover: (d: number | null) => void; onPick: (d: number) => void
  children: (x: (d: number) => number, y: (v: number) => number, band: number) => ReactNode
}

/** Shared axes, hover bands and day picking. Keyboard users pick days with the slider. */
function Frame({ title, values, height, active, onHover, onPick, children }: FrameProps) {
  const [ref, w] = useWidth()
  const { min, max, ticks } = scale(values)
  const band = (w - PAD.l - PAD.r - 24) / 5
  const x = (d: number) => PAD.l + 12 + d * band
  const y = (v: number) => PAD.t + ((max - v) / (max - min)) * (height - PAD.t - PAD.b)
  return (
    <div ref={ref}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={title} className="block overflow-visible text-[13px]">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l - 6} x2={w} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--muted)' : 'var(--line)'} />
              <text x={PAD.l - 12} y={y(t) + 4} textAnchor="end" fill="var(--muted)" className="narrow">{inrShort(t)}</text>
            </g>
          ))}
          <rect className="move" x={x(active) - 21} width={42} y={0} height={height} rx={14} fill="var(--ink)" opacity={0.055} />
          {children(x, y, band)}
          {[0, 1, 2, 3, 4, 5].map((d) => (
            <rect
              key={d} x={x(d) - band / 2} width={band} y={0} height={height} fill="transparent" className="cursor-pointer"
              onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(d)} onPointerLeave={() => onHover(null)} onClick={() => onPick(d)}
            />
          ))}
        </svg>
      )}
    </div>
  )
}

function DayTable({ caption, heads, rows }: { caption: string; heads: string[]; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead><tr><th>Office days a week</th>{heads.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, d) => <tr key={d}><th>{d}</th>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

const daysText = (d: number) => (d === 0 ? 'zero office days' : `${d} office ${d === 1 ? 'day' : 'days'} a week`)
interface ChartProps { s: Scenario; setDays: (d: number) => void }

export function AttendanceChart({ s, setDays }: ChartProps) {
  const [hover, setHover] = useState<number | null>(null)
  const all = byAttendance(s)
  const d = hover ?? s.offer.officeDays
  const at = all[d]!
  const path = (y: (v: number) => number, x: (d: number) => number, pick: (c: Comparison) => number) =>
    all.map((c, i) => `${x(i)},${y(pick(c))}`)
  return (
    <section aria-labelledby="attendance">
      <h2 id="attendance" className="text-2xl font-semibold tracking-tight">The offer at {daysText(d)}</h2>
      <dl className="mt-1.5 mb-4 flex flex-wrap gap-x-6 gap-y-1">
        <Key colour="var(--cash)" label="Cash, monthly" value={<Ticker value={at.cash.monthly} format={signed} />} />
        <Key colour="var(--time)" label="After valuing time" value={<Ticker value={at.timed.monthly} format={signed} />} />
      </dl>
      <Frame title="Monthly gain or loss by office days" height={230} active={d} onHover={setHover} onPick={setDays} values={all.flatMap((c) => [c.cash.monthly, c.timed.monthly])}>
        {(x, y) => {
          const cash = path(y, x, (c) => c.cash.monthly), timed = path(y, x, (c) => c.timed.monthly)
          return (
            <>
              <polygon points={[...cash, ...timed.toReversed()].join(' ')} fill="var(--time)" opacity={0.14} />
              <polyline points={timed.join(' ')} fill="none" stroke="var(--time)" strokeWidth={2.5} />
              <polyline points={cash.join(' ')} fill="none" stroke="var(--cash)" strokeWidth={2.5} />
              {all.map((c, i) => [c.timed.monthly, c.cash.monthly].map((v, k) => (
                <circle key={`${i}${k}`} className="move" cx={x(i)} cy={y(v)} r={i === d ? 6.5 : 3.5} fill={k ? 'var(--cash)' : 'var(--time)'} stroke="var(--bg)" strokeWidth={2} />
              )))}
            </>
          )
        }}
      </Frame>
      <div style={{ paddingLeft: PAD.l + 12 - THUMB / 2, paddingRight: PAD.r + 12 - THUMB / 2 }}>
        <DaysRange value={s.offer.officeDays} label="New offer: office days per week" onChange={setDays} />
        <div className="text-muted -mt-1 flex justify-between text-sm" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((n) => <span key={n} className={`text-center ${n === d ? 'text-ink font-semibold' : ''}`} style={{ width: THUMB }}>{n}</span>)}
        </div>
      </div>
      <p className="text-muted mt-1 text-center text-sm">Office days a week in the new job. Drag, or tap the chart.</p>
      <DayTable caption="Monthly outcome by office days" heads={['Cash', 'After valuing time']} rows={all.map((c) => [signed(c.cash.monthly), signed(c.timed.monthly)])} />
    </section>
  )
}

export function BreakEvenChart({ s, setDays }: ChartProps) {
  const [hover, setHover] = useState<number | null>(null)
  const all = byAttendance(s)
  const d = hover ?? s.offer.officeDays
  const at = all[d]!
  const pct = (p: number | null) => (p === null ? '' : ` (${num(p, 2)}%)`)
  return (
    <section aria-labelledby="breakeven">
      <h2 id="breakeven" className="text-2xl font-semibold tracking-tight">The hike you need at each attendance level</h2>
      <dl className="mt-1.5 mb-4 flex flex-wrap gap-x-6 gap-y-1">
        <Key colour="var(--cash)" label="To cover costs" value={<><Ticker value={at.cash.breakEvenHike} />{pct(at.cash.breakEvenPct)}</>} />
        <Key colour="var(--time)" label="To cover time too" value={<><Ticker value={at.timed.breakEvenHike} />{pct(at.timed.breakEvenPct)}</>} />
        <Key colour="var(--ink)" line label="Offered" value={<Ticker value={at.hike} />} />
      </dl>
      <Frame title="Required monthly hike by office days" height={250} active={d} onHover={setHover} onPick={setDays} values={[at.hike, ...all.flatMap((c) => [c.cash.breakEvenHike, c.timed.breakEvenHike])]}>
        {(x, y) => (
          <>
            {all.map((c, i) => [c.cash.breakEvenHike, c.timed.breakEvenHike].map((v, k) => (
              <rect
                key={`${i}${k}`} className="move" x={x(i) + (k ? 1 : -13)} width={12} rx={3} y={Math.min(y(0), y(v))} height={Math.max(Math.abs(y(v) - y(0)), 2)}
                fill={k ? 'var(--time)' : 'var(--cash)'} opacity={i === d ? 1 : 0.62}
              />
            )))}
            <line x1={PAD.l - 6} x2="100%" y1={y(at.hike)} y2={y(at.hike)} stroke="var(--ink)" strokeWidth={1.75} strokeDasharray="5 5" />
          </>
        )}
      </Frame>
      <div className="text-muted flex justify-between text-sm" style={{ paddingLeft: PAD.l + 12 - THUMB / 2, paddingRight: PAD.r + 12 - THUMB / 2 }} aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((n) => <span key={n} className={`text-center ${n === d ? 'text-ink font-semibold' : ''}`} style={{ width: THUMB }}>{n}</span>)}
      </div>
      <p className="text-muted mt-1 text-center text-sm">Office days a week in the new job</p>
      <DayTable caption="Required monthly hike by office days" heads={['To cover costs', 'To cover time too']} rows={all.map((c) => [inr(c.cash.breakEvenHike), inr(c.timed.breakEvenHike)])} />
    </section>
  )
}

/** Walks from the hike to what is left. The amber step is set apart because no money changes hands. */
export function Waterfall({ c, timeValue }: { c: Comparison; timeValue: number }) {
  const bonus = c.bonusDiff / 12, costs = -c.extraCosts / 12
  const afterBonus = c.hike + bonus
  const points = [0, c.hike, afterBonus, c.cash.monthly, c.timed.monthly]
  const lo = Math.min(...points), span = Math.max(...points) - lo || 1
  const at = (v: number) => ((v - lo) / span) * 100
  const row = (label: string, amount: number, from: number, to: number, colour: string, total = false) => (
    <div className={`grid grid-cols-[1fr_auto] items-center gap-x-4 py-2 sm:grid-cols-[14rem_1fr_6.5rem] ${total ? 'font-semibold' : ''}`}>
      <dt>{label}</dt>
      <dd className="text-right text-lg sm:order-last"><Ticker value={amount} format={total ? inr : signed} /></dd>
      <div className="relative col-span-2 h-3.5 sm:col-span-1" aria-hidden>
        <div className="bg-muted absolute -inset-y-1 w-px opacity-60" style={{ left: `${at(0)}%` }} />
        <div className="move absolute inset-y-0 rounded-[4px]" style={{ left: `${at(Math.min(from, to))}%`, width: `max(2px, ${at(Math.max(from, to)) - at(Math.min(from, to))}%)`, background: colour, opacity: total ? 1 : 0.5 }} />
      </div>
    </div>
  )
  return (
    <section aria-label="How the monthly figure is worked out">
      <dl>
        {row(c.hike < 0 ? 'Pay cut' : 'Salary hike', c.hike, 0, c.hike, 'var(--muted)')}
        {bonus !== 0 && row('Bonus difference', bonus, c.hike, afterBonus, 'var(--muted)')}
        {row('Commute and office costs', costs, afterBonus, c.cash.monthly, 'var(--cash)')}
        {row('Cash difference', c.cash.monthly, 0, c.cash.monthly, 'var(--cash)', true)}
      </dl>
      <p className="border-line text-muted mt-2 border-t border-dashed pt-3 text-sm">
        Not money leaving your account: {num(Math.abs(c.extraHours), 1)} {c.extraHours < 0 ? 'fewer' : 'extra'} commuting hours a year at {inr(timeValue)} each
      </p>
      <dl>
        {row('Value of that time', -c.timeCost / 12, c.cash.monthly, c.timed.monthly, 'var(--time)')}
        {row('After valuing time', c.timed.monthly, 0, c.timed.monthly, 'var(--time)', true)}
      </dl>
      <p className="text-muted mt-1 text-sm">All figures per month.</p>
    </section>
  )
}
