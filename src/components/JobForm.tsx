import { Bike, Car, CarTaxiFront, Footprints, RotateCcw, TrainFront } from 'lucide-react'
import type { ReactNode } from 'react'
import { LIMITS, usesFare, usesFuel, type Job, type Mode, type Scenario } from '../lib/calc'
import { DaysRange, NumField } from './ui'

const MODES: Record<Mode, [string, typeof Car]> = {
  car: ['Car', Car], bike: ['Two-wheeler', Bike], cab: ['Cab or auto', CarTaxiFront], transit: ['Metro or bus', TrainFront], walk: ['Walk or cycle', Footprints],
}
type Side = 'current' | 'offer'
const SIDES: [Side, string][] = [['current', 'Current job'], ['offer', 'New offer']]
type NumKey = Exclude<keyof Job, 'mode'>

const GRID = 'grid grid-cols-2 items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_9rem_9rem]'

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className={`${GRID} py-1.5`}>
      <div className="col-span-2 leading-tight sm:col-span-1">
        {label}{hint && <span className="text-muted text-sm max-sm:before:content-[',_'] sm:block">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export default function JobForm({ s, set, onReset }: { s: Scenario; set: (s: Scenario) => void; onReset: () => void }) {
  const patch = (side: Side, p: Partial<Job>) => set({ ...s, [side]: { ...s[side], ...p } })

  const row = (key: NumKey, label: string, o: { hint?: string; prefix?: string; suffix?: string; step?: number; when?: (m: Mode) => boolean } = {}) => {
    const shows = (side: Side) => !o.when || o.when(s[side].mode)
    if (!shows('current') && !shows('offer')) return null
    return (
      <Row label={label} hint={o.hint}>
        {SIDES.map(([side, name]) => shows(side) ? (
          <NumField
            key={side} label={`${name}: ${label}`} value={s[side][key]} max={LIMITS[key]} step={o.step}
            prefix={o.prefix} suffix={o.suffix} onChange={(n) => patch(side, { [key]: n })}
          />
        ) : <span key={side} className="text-muted px-3 text-sm">Not needed</span>)}
      </Row>
    )
  }
  const money = (key: NumKey, label: string, hint?: string, step = 10) => row(key, label, { hint, prefix: '₹', step })
  const idle = SIDES.filter(([side]) => s[side].officeDays === 0).map(([, name]) => name.toLowerCase())

  return (
    <form className="glass rounded-[1.75rem] p-4 sm:p-6" onSubmit={(e) => e.preventDefault()} aria-label="Job details">
      <div className={`${GRID} mb-1 text-lg font-semibold`}>
        <button type="button" className="btn -ml-3 justify-self-start px-3 text-sm font-medium max-sm:hidden" onClick={onReset}>
          <RotateCcw size={15} /> Reset
        </button>
        {SIDES.map(([side, name]) => <h2 key={side} className="px-1">{name}</h2>)}
      </div>

      {money('monthly', 'Take-home pay', 'per month', 1000)}
      {money('bonus', 'Bonus after tax', 'per year', 5000)}

      <Row label="Office days" hint="per week">
        {SIDES.map(([side, name]) => (
          <div key={side} className="flex items-center gap-2.5">
            <DaysRange value={s[side].officeDays} label={`${name}: office days per week`} onChange={(n) => patch(side, { officeDays: n })} />
            <output className="w-3 text-lg font-semibold">{s[side].officeDays}</output>
          </div>
        ))}
      </Row>
      {row('weeks', 'Working weeks', { hint: 'per year' })}

      <fieldset className="border-line mt-3 border-t pt-3">
        <legend className="sr-only">Costs for each office day</legend>
        <p className="text-muted mb-1 text-sm">
          For each office day, both ways.{idle.length > 0 && ` Not counted for the ${idle.join(' or ')}, which has no office days.`}
        </p>
        {row('minutes', 'Travel time', { hint: 'round trip', suffix: 'min', step: 5 })}
        {row('distance', 'Distance', { hint: 'round trip', suffix: 'km' })}
        <Row label="Transport">
          {SIDES.map(([side, name]) => {
            const Icon = MODES[s[side].mode][1]
            return (
              <div key={side} className="field relative flex items-center">
                <Icon size={17} className="text-muted pointer-events-none absolute left-3" aria-hidden />
                <select
                  className="narrow h-full w-full appearance-none truncate rounded-[inherit] bg-transparent pr-2 pl-9 outline-none" aria-label={`${name}: transport mode`}
                  value={s[side].mode} onChange={(e) => patch(side, { mode: e.target.value as Mode })}
                >
                  {Object.entries(MODES).map(([m, [text]]) => <option key={m} value={m} className="bg-solid text-ink">{text}</option>)}
                </select>
              </div>
            )
          })}
        </Row>
        {row('fare', 'Fare', { hint: 'per day', prefix: '₹', step: 10, when: usesFare })}
        {row('fuelPrice', 'Fuel price', { hint: 'per litre', prefix: '₹', when: usesFuel })}
        {row('mileage', 'Mileage', { suffix: 'km/l', when: usesFuel })}
        {money('parking', 'Parking and tolls')}
        {money('food', 'Extra food')}
        {money('other', 'Other office costs')}
      </fieldset>

      <fieldset className="border-line mt-3 grid grid-cols-2 gap-3 border-t pt-4">
        <legend className="sr-only">Used for both jobs</legend>
        <div>
          <div className="mb-1 leading-tight">Value of your time</div>
          <NumField label="Value of your time per hour" value={s.timeValue} max={LIMITS.timeValue} step={50} prefix="₹" suffix="/ hour" onChange={(n) => set({ ...s, timeValue: n })} />
        </div>
        <div>
          <div className="mb-1 leading-tight">Working day</div>
          <NumField label="Working hours per day" value={s.hoursPerDay} min={1} max={LIMITS.hoursPerDay} suffix="hours" onChange={(n) => set({ ...s, hoursPerDay: n })} />
        </div>
      </fieldset>
      <button type="button" className="btn mt-3 w-full text-sm sm:hidden" onClick={onReset}><RotateCcw size={15} /> Reset to example</button>
    </form>
  )
}
