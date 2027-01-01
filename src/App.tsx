import { Bookmark, Moon, Share2, Sun } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AttendanceChart, BreakEvenChart, Waterfall } from './components/charts'
import { ScenariosDialog, ShareDialog } from './components/dialogs'
import JobForm from './components/JobForm'
import { Ticker, VerdictLine } from './components/ui'
import { atDays, compare, DEFAULTS, type Comparison } from './lib/calc'
import { inr, num, signed, signedNum, timeVerdict, verdict, verdictText } from './lib/format'
import { loadDraft, saveDraft, setTheme } from './lib/store'

function YearTable({ c }: { c: Comparison }) {
  const rows: [string, number | null, number | null, (n: number) => string, (n: number) => string][] = [
    ['Net income', c.current.income, c.offer.income, inr, signed],
    ['Commute and office costs', c.current.costs, c.offer.costs, inr, signed],
    ['Disposable income', c.current.disposable, c.offer.disposable, inr, signed],
    ['Commuting hours', c.current.commuteHours, c.offer.commuteHours, (n) => num(n, 1), (n) => signedNum(n, 1)],
    ['Equivalent working days lost', c.current.workdaysLost, c.offer.workdaysLost, (n) => num(n, 1), (n) => signedNum(n, 1)],
    ['Earnings per hour, commute included', c.current.hourly, c.offer.hourly, inr, signed],
  ]
  const cell = (n: number | null, f: (n: number) => string) => (n === null ? 'n/a' : <Ticker value={n} format={f} />)
  return (
    <section aria-labelledby="year">
      <h2 id="year" className="text-2xl font-semibold tracking-tight">A year in each job</h2>
      <table className="mt-3 w-full max-sm:block">
        <thead className="text-muted text-sm max-sm:block">
          <tr className="max-sm:grid max-sm:grid-cols-3">
            <td className="max-sm:hidden" />
            {['Current', 'New offer', 'Difference'].map((h) => <th key={h} scope="col" className="pb-1 text-right font-normal max-sm:first-of-type:text-left">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-line divide-y max-sm:block">
          {rows.map(([label, a, b, f, diff]) => (
            <tr key={label} className={`max-sm:grid max-sm:grid-cols-3 max-sm:py-2.5 ${label === 'Disposable income' ? 'text-cash font-semibold' : ''}`}>
              <th scope="row" className="py-3 pr-3 text-left leading-tight [font-weight:inherit] max-sm:col-span-3 max-sm:pt-0 max-sm:pb-1">{label}</th>
              <td className="text-right max-sm:text-left">{cell(a, f)}</td>
              <td className="pl-4 text-right max-sm:pl-0">{cell(b, f)}</td>
              <td className="pl-4 text-right font-semibold max-sm:pl-0">{cell(a === null || b === null ? null : b - a, diff)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted mt-2 text-sm">Money and hours only. Your value of time is not used in this table.</p>
    </section>
  )
}

function Outcomes({ c }: { c: Comparison }) {
  const pct = (p: number | null) => (p === null ? 'n/a' : <Ticker value={p} format={(n) => `${signedNum(n, 2)}%`} />)
  const rows = [
    ['Break-even take-home, monthly', <Ticker value={c.cash.breakEven} />, <Ticker value={c.timed.breakEven} />],
    ['Minimum hike needed', pct(c.cash.breakEvenPct), pct(c.timed.breakEvenPct)],
    ['Gain or loss, yearly', <Ticker value={c.cash.annual} format={signed} />, <Ticker value={c.timed.annual} format={signed} />],
    ['Over five years, inputs unchanged', <Ticker value={c.cash.fiveYear} format={signed} />, <Ticker value={c.timed.fiveYear} format={signed} />],
  ] as const
  return (
    <section aria-labelledby="ask">
      <h2 id="ask" className="text-2xl font-semibold tracking-tight">What to negotiate for</h2>
      <table className="mt-3 w-full">
        <thead>
          <tr className="text-sm"><td /><th scope="col" className="text-cash pb-1 text-right font-semibold">Cash only</th><th scope="col" className="text-time-ink whitespace-nowrap pb-1 pl-4 text-right font-semibold">Time valued</th></tr>
        </thead>
        <tbody className="divide-line divide-y">
          {rows.map(([label, a, b]) => (
            <tr key={label}><th scope="row" className="py-3 pr-2 text-left leading-tight font-normal">{label}</th><td className="text-right font-semibold whitespace-nowrap">{a}</td><td className="pl-4 text-right whitespace-nowrap font-semibold">{b}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default function App() {
  const [s, setS] = useState(loadDraft)
  const [dialog, setDialog] = useState<'share' | 'saved' | null>(null)
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const [seen, setSeen] = useState(true)
  const [spoken, setSpoken] = useState('')
  const hero = useRef<HTMLDivElement>(null)
  const c = useMemo(() => compare(s), [s])
  const v = verdict(c), t = timeVerdict(c, s.timeValue)
  const setDays = (d: number) => setS((p) => atDays(p, d))
  const reset = () => setS(DEFAULTS)
  const sentence = `${verdictText(v)} ${verdictText(t)}`

  // Save and announce once typing settles.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const id = setTimeout(() => saveDraft(s), 250)
    return () => clearTimeout(id)
  }, [s])
  useEffect(() => { const id = setTimeout(() => setSpoken(sentence), 900); return () => clearTimeout(id) }, [sentence])
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { rootMargin: '-72px 0px 0px' })
    io.observe(hero.current!)
    return () => io.disconnect()
  }, [])

  return (
    <div className="mx-auto max-w-[82rem] px-4 pb-28 sm:px-8 lg:pb-16">
      <header className="flex min-h-18 items-center gap-1 py-3">
        <div className="mr-auto flex items-baseline gap-4">
          <h1 className="text-2xl font-bold tracking-tight">OfficeTax</h1>
          <p className="text-muted max-md:hidden">Is your salary hike worth the commute?</p>
        </div>
        <button className="btn max-sm:w-11 max-sm:px-0" onClick={() => setDialog('saved')}><Bookmark size={18} /><span className="max-sm:sr-only">Scenarios</span></button>
        <button className="btn w-11 px-0" aria-label={`Use ${dark ? 'light' : 'dark'} theme`} onClick={() => { setTheme(dark ? 'light' : 'dark'); setDark(!dark) }}>
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <button className="btn btn-primary ml-1" onClick={() => setDialog('share')}><Share2 size={17} /> Share</button>
      </header>

      <main className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,31rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:pt-4">
        <div ref={hero} className="lg:col-start-2 lg:row-start-1">
          <p className="text-[clamp(2rem,1.1rem+3.1vw,3.6rem)] leading-[1.04] font-semibold tracking-[-0.025em] text-balance"><VerdictLine v={v} tone="text-cash" /></p>
          <p className="text-muted mt-3 max-w-[36rem] text-xl leading-snug sm:text-2xl"><VerdictLine v={t} tone="text-time-ink font-semibold" /></p>
          <p className="sr-only" role="status">{spoken}</p>
        </div>
        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1"><JobForm s={s} set={setS} onReset={reset} /></div>
        <div className="space-y-12 lg:col-start-2 lg:row-start-2">
          <Waterfall c={c} timeValue={s.timeValue} />
          <AttendanceChart s={s} setDays={setDays} />
        </div>
      </main>

      <div className="border-line mt-14 grid gap-x-16 gap-y-14 border-t pt-12 lg:grid-cols-2">
        <BreakEvenChart s={s} setDays={setDays} />
        <Outcomes c={c} />
        <div className="lg:col-span-2"><YearTable c={c} /></div>
      </div>

      <footer className="text-muted mt-14 text-sm">Example figures are fictional. Estimates only, not financial or tax advice. Nothing you enter leaves this browser.</footer>

      <div
        aria-hidden inert
        className={`glass move fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] grid grid-cols-2 rounded-3xl px-5 py-2.5 lg:hidden ${seen ? 'translate-y-28 opacity-0' : ''}`}
      >
        <div><div className="text-muted text-sm leading-tight">Cash a month</div><div className="text-cash text-xl font-bold"><Ticker value={c.cash.monthly} format={signed} /></div></div>
        <div className="text-right"><div className="text-muted text-sm leading-tight">After valuing time</div><div className="text-time-ink text-xl font-bold"><Ticker value={c.timed.monthly} format={signed} /></div></div>
      </div>

      <ShareDialog open={dialog === 'share'} onClose={() => setDialog(null)} s={s} c={c} />
      <ScenariosDialog open={dialog === 'saved'} onClose={() => setDialog(null)} s={s} onLoad={setS} onReset={reset} />
    </div>
  )
}
