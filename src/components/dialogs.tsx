import { Download, Share2, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Comparison, Scenario } from '../lib/calc'
import { CARD, drawCard } from '../lib/card'
import { verdict, verdictText } from '../lib/format'
import { clearAll, loadSaved, storeSaved, type Saved } from '../lib/store'
import { Modal } from './ui'

interface Base { open: boolean; onClose: () => void; s: Scenario }

export function ShareDialog({ open, onClose, s, c }: Base & { c: Comparison }) {
  const [show, setShow] = useState(false)
  const [note, setNote] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([], 'a.png', { type: 'image/png' })] })
  useEffect(() => { if (open && canvas.current) void drawCard(canvas.current, s, c, show) }, [open, s, c, show])
  const close = () => { setShow(false); setNote(''); onClose() }

  const exportPng = (share: boolean) => canvas.current?.toBlob(async (blob) => {
    if (!blob) return setNote('The image could not be created. Try again.')
    const file = new File([blob], 'officetax-summary.png', { type: 'image/png' })
    if (share) return void navigator.share({ files: [file] }).catch(() => {})
    const url = URL.createObjectURL(blob)
    Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNote('Image downloaded.')
  }, 'image/png')

  return (
    <Modal open={open} onClose={close} title="Share your result">
      <canvas ref={canvas} width={CARD.w} height={CARD.h} role="img" aria-label={`Summary card: ${verdictText(verdict(c))}`} className="mx-auto h-auto max-h-[56dvh] w-auto max-w-full rounded-2xl shadow-lg" />
      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" className="accent-cash size-5" checked={show} onChange={(e) => setShow(e.target.checked)} />
        <span>Show both take-home salaries<span className="text-muted block text-sm">{show ? 'Anyone who sees the card can read them.' : 'Hidden. The card shows only the difference.'}</span></span>
      </label>
      <div className="mt-4 flex gap-2">
        <button className="btn btn-primary flex-1" onClick={() => exportPng(false)}><Download size={18} /> Download PNG</button>
        {canShare && <button className="btn border-line flex-1 border" onClick={() => exportPng(true)}><Share2 size={18} /> Share</button>}
      </div>
      <p role="status" className="text-muted mt-2 text-center text-sm empty:hidden">{note}</p>
    </Modal>
  )
}

export function ScenariosDialog({ open, onClose, s, onLoad, onReset }: Base & { onLoad: (s: Scenario) => void; onReset: () => void }) {
  const [list, setList] = useState<Saved[]>(loadSaved)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState(false)
  const close = () => { setNote(''); setConfirm(false); onClose() }
  const update = (next: Saved[], message: string) => {
    if (!storeSaved(next)) return setNote('This browser is blocking storage, so nothing was saved.')
    setList(next)
    setNote(message)
  }
  return (
    <Modal open={open} onClose={close} title="Saved scenarios">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const label = name.trim() || `Scenario ${list.length + 1}`
          update([{ id: crypto.randomUUID?.() ?? String(Date.now()), name: label, at: Date.now(), scenario: s }, ...list], `Saved “${label}”.`)
          setName('')
        }}
      >
        <input className="field min-w-0 flex-1 px-3" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Name this comparison" aria-label="Scenario name" />
        <button className="btn btn-primary">Save</button>
      </form>
      <p role="status" className="text-muted mt-2 text-sm empty:hidden">{note}</p>
      {list.length === 0 ? (
        <p className="text-muted py-8 text-center">Nothing saved yet. Save this comparison to come back to it later.</p>
      ) : (
        <ul className="divide-line my-3 divide-y">
          {list.map((x) => (
            <li key={x.id} className="flex items-center gap-1 py-1.5">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{x.name}</div>
                <div className="text-muted text-sm">{new Date(x.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
              </div>
              <button className="btn" onClick={() => { onLoad(x.scenario); close() }} aria-label={`Open ${x.name}`}>Open</button>
              <button className="btn w-11 px-0" onClick={() => update(list.filter((y) => y.id !== x.id), `Deleted “${x.name}”.`)} aria-label={`Delete ${x.name}`}><Trash2 size={17} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="border-line border-t pt-3">
        <p className="text-muted text-sm">Everything stays in this browser.</p>
        <div className="mt-1 -ml-3 flex flex-wrap">
          <button className="btn px-3" onClick={() => { onReset(); close() }}>Reset to example</button>
          {confirm
            ? <button autoFocus className="btn btn-primary" onClick={() => { clearAll(); setList([]); onReset(); setConfirm(false); setNote('All saved data cleared.') }}>Yes, delete everything</button>
            : <button className="btn px-3" onClick={() => setConfirm(true)}>Clear all data</button>}
        </div>
      </div>
    </Modal>
  )
}
