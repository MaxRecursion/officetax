import { DEFAULTS, LIMITS, type Job, type Mode, type Scenario } from './calc'

const KEYS = { draft: 'officetax:draft', saved: 'officetax:saved', theme: 'officetax:theme' }
export interface Saved { id: string; name: string; at: number; scenario: Scenario }

const MODES: Mode[] = ['car', 'bike', 'cab', 'transit', 'walk']
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const clean = (v: unknown, fallback: number, max: number, min = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback

function parseJob(v: unknown, base: Job): Job {
  const src = isObj(v) ? v : {}
  const out = { ...base }
  for (const k of Object.keys(base) as (keyof Job)[]) {
    if (k === 'mode') out.mode = MODES.includes(src.mode as Mode) ? (src.mode as Mode) : base.mode
    else out[k] = clean(src[k], base[k], LIMITS[k])
  }
  out.officeDays = Math.round(out.officeDays)
  return out
}

/** Accepts anything that was in storage and always returns a usable scenario. */
export function parseScenario(v: unknown): Scenario {
  const src = isObj(v) ? v : {}
  return {
    current: parseJob(src.current, DEFAULTS.current),
    offer: parseJob(src.offer, DEFAULTS.offer),
    timeValue: clean(src.timeValue, DEFAULTS.timeValue, LIMITS.timeValue),
    hoursPerDay: clean(src.hoursPerDay, DEFAULTS.hoursPerDay, LIMITS.hoursPerDay, 1),
  }
}

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

export const loadDraft = () => parseScenario(read(KEYS.draft))
export function saveDraft(s: Scenario) {
  if (s !== DEFAULTS) return void write(KEYS.draft, s)
  try { localStorage.removeItem(KEYS.draft) } catch { /* storage unavailable */ }
}
export const storeSaved = (list: Saved[]) => write(KEYS.saved, list)
export function loadSaved(): Saved[] {
  const v = read(KEYS.saved)
  if (!Array.isArray(v)) return []
  return v.filter(isObj).map((x, i) => ({
    id: String(x.id ?? i), name: String(x.name ?? 'Untitled'), at: clean(x.at, 0, 8.64e15), scenario: parseScenario(x.scenario),
  }))
}
export function setTheme(t: 'light' | 'dark') {
  document.documentElement.dataset.theme = t
  try { localStorage.setItem(KEYS.theme, t) } catch { /* storage unavailable */ }
}
export function clearAll() {
  try { Object.values(KEYS).forEach((k) => localStorage.removeItem(k)) } catch { /* storage unavailable */ }
}
