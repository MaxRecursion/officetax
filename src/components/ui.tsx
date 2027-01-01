import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { inr, type Verdict } from '../lib/format'

/** A number that eases to its new value; assistive tech only ever sees the final one. */
export function Ticker({ value, format = inr }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value)
  const last = useRef(value)
  useEffect(() => {
    const from = last.current
    if (from === value) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let raf = requestAnimationFrame(function step(now) {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / 380))
      last.current = t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3)
      setShown(last.current)
      if (t < 1) raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <><span aria-hidden>{format(shown)}</span><span className="sr-only">{format(value)}</span></>
}

export function VerdictLine({ v, tone }: { v: Verdict; tone: string }) {
  return (
    <>{v.before}<span className={`${tone} whitespace-nowrap`}>{typeof v.figure === 'number' ? <Ticker value={v.figure} /> : v.figure}</span>{v.after}</>
  )
}

interface NumProps {
  label: string; value: number; max: number; min?: number; step?: number
  prefix?: string; suffix?: string; onChange: (n: number) => void
}

export function NumField({ label, value, max, min = 0, step = 1, prefix, suffix, onChange }: NumProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const editing = draft !== null
  // Swapping "2,15,000" for "215000" drops the selection, so restore it before the next keystroke.
  useLayoutEffect(() => { if (editing) input.current?.select() }, [editing])
  const commit = (n: number) => onChange(Math.min(max, Math.max(min, n)))
  return (
    <label className="field flex items-center gap-1 px-3">
      {prefix && <span className="text-muted" aria-hidden>{prefix}</span>}
      <input
        ref={input} className="w-full min-w-0 bg-transparent outline-none" aria-label={label} inputMode="decimal" autoComplete="off" placeholder="0"
        value={draft ?? value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
        onFocus={(e) => {
          const el = e.target, raw = value ? String(value) : ''
          setDraft(raw)
          requestAnimationFrame(() => el.value === raw && el.select())
        }}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const text = e.target.value.replace(/[^\d.]/g, '')
          const n = parseFloat(text) || 0
          setDraft(n > max ? String(max) : text)
          commit(n)
        }}
        onKeyDown={(e) => {
          const dir = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
          if (!dir) return
          e.preventDefault()
          const n = Math.min(max, Math.max(min, value + dir * step))
          setDraft(String(n)); onChange(n)
        }}
      />
      {suffix && <span className="text-muted narrow text-sm whitespace-nowrap" aria-hidden>{suffix}</span>}
    </label>
  )
}

export function DaysRange({ value, label, onChange }: { value: number; label: string; onChange: (n: number) => void }) {
  return (
    <input
      type="range" className="range" min={0} max={5} step={1} value={value} aria-label={label}
      aria-valuetext={`${value} office ${value === 1 ? 'day' : 'days'} a week`}
      style={{ '--fill': `${value * 20}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d?.open) d?.showModal()
    if (!open && d?.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref} onClose={onClose} aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}
      className="bg-solid text-ink m-auto max-h-[92dvh] w-[min(30rem,calc(100vw-1.5rem))] rounded-[1.75rem] p-0 shadow-2xl"
    >
      {open && (
        <div className="p-5 sm:p-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
            <button className="btn -mr-3 w-11 px-0" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
