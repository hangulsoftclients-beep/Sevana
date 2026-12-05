import { useMemo, useState } from 'react'
import { ArrowLeft, Calculator as CalcIcon, Plus } from 'lucide-react'
import { useStore } from '../store'

/* Medicine build-up calculator: Figma 818:22594 and 1584:95649. */

const forms = ['Tablet', 'Capsule', 'Extended-release', 'Liquid', 'Injection']
const halfLives = [2, 4, 6, 8, 12, 16, 20, 24, 36, 48, 72, 96]
type In = { name: string; form: string; dose: string; perDay: string; hl: string }

/** Amount in the body right after each dose, for a one-compartment model with first-order elimination. */
export function buildUp(dose: number, perDay: number, hl: number, qty: number[]) {
  const tau = 24 / perDay, r = Math.pow(0.5, tau / hl), steady = dose / (1 - r)
  let amt = 0
  return { tau, r, steady, rows: qty.map(q => { amt = amt * r + q * dose; return { total: amt, pct: steady ? (100 * amt) / steady : 0 } }) }
}
const fmtDays = (h: number) => { const a = (4 * h) / 24, b = (5 * h) / 24, f = (x: number) => (x < 10 ? +x.toFixed(1) : Math.round(x)).toString(); return `${f(a)}–${f(b)} days` }

export default function Calculator({ onBack }: { onBack: () => void }) {
  const { state } = useStore()
  const first = state.profile.medicines.find(m => !m.stopped)
  const [f, setF] = useState<In>({ name: first?.name || 'Sample medicine', form: 'Tablet', dose: (first?.dose.match(/[\d.]+/)?.[0]) || '50', perDay: '2', hl: '12' })
  const [run, setRun] = useState<In>(f)
  const [qty, setQty] = useState<number[]>(() => defaultRows(+f.perDay, +f.hl))
  const dose = Number(run.dose) || 0, perDay = Number(run.perDay) || 1, hl = Number(run.hl) || 1
  const res = useMemo(() => buildUp(dose, perDay, hl, qty), [dose, perDay, hl, qty])
  const set = (p: Partial<In>) => setF({ ...f, ...p })
  const calc = () => { setRun(f); setQty(defaultRows(Number(f.perDay) || 1, Number(f.hl) || 1)) }
  const factor = 1 / (1 - res.r)

  return (
    <>
      <button className="link row small" style={{ gap: 6, alignSelf: 'flex-start', color: 'var(--ink)' }} onClick={onBack}><ArrowLeft size={15} />back</button>
      <div className="calc-top">
        <div className="card calc-form">
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}><span className="icon-tile" style={{ width: 30, height: 30 }}><CalcIcon size={14} /></span>
            <div><div className="h-md">Medicine build-up</div><div className="tiny muted">Estimates how long it takes to reach steady state. This is not a personalized dosing guide.</div></div></div>
          <div className="field"><label className="label">Medicine name</label>
            <input className="input" list="calc-meds" value={f.name} onChange={e => set({ name: e.target.value })} />
            <datalist id="calc-meds">{state.profile.medicines.filter(m => !m.stopped).map(m => <option key={m.name} value={m.name} />)}</datalist></div>
          <div className="field"><label className="label">Formulation</label><select className="select" value={f.form} onChange={e => set({ form: e.target.value })}>{forms.map(x => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label className="label">Dose</label>
            <div className="calc-unit"><input className="input" inputMode="decimal" value={f.dose} onChange={e => set({ dose: e.target.value.replace(/[^\d.]/g, '') })} /><span>mg</span></div>
            <span className="tiny muted">Enter the amount in mg, such as 50 mg. Total in body multiplies the build-up level by this amount.</span></div>
          <div className="field"><label className="label">Time per day</label><select className="select" value={f.perDay} onChange={e => set({ perDay: e.target.value })}>{[1, 2, 3, 4].map(x => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label className="label">Half- Life (hours) <span style={{ color: 'var(--danger)' }}>*</span></label>
            <select className="select" value={f.hl} onChange={e => set({ hl: e.target.value })}>{halfLives.map(x => <option key={x}>{x}</option>)}</select></div>
          <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={!Number(f.dose)} onClick={calc}><CalcIcon size={14} />Calculate build-up</button>
          <span className="tiny muted">Estimate only, based on reported half-life and doses actually taken. Not personalized medical guidance. Talk to the prescriber about missed doses.</span>
        </div>
        <div className="calc-est">
          <div><div className="h-md">Your estimate</div><div className="small muted">Shown for the values on the left.</div></div>
          <div className="card" style={{ padding: 16 }}><BuildChart hl={hl} tau={res.tau} r={res.r} /></div>
          <div className="grid-2">
            <div className="card calc-stat"><span className="tiny muted">Time to steady state</span><b>{fmtDays(hl)}</b></div>
            <div className="card calc-stat"><span className="tiny muted">Build-up level</span><b>About {factor < 10 ? +factor.toFixed(1) : Math.round(factor)}× a dose</b></div>
          </div>
          <span className="tiny">Steady state is usually reached after about 4 to 5 half-lives.</span>
        </div>
      </div>
      <div className="card stack" style={{ gap: 12 }}>
        <div><div className="h-md">Dose by dose</div><div className="small muted">{run.name} · {dose} mg · {perDay} {perDay === 1 ? 'time' : 'times'} per day · half-life {hl} h. Doses are about {+res.tau.toFixed(1)} h apart.</div></div>
        <div className="calc-table">
          <div className="calc-tr head"><span>Dose #</span><span>Day</span><span>Quantity given</span><span>Total in body (mg)</span><span>Built up</span></div>
          {res.rows.map((r, i) => {
            const near = r.pct >= 95
            return (
              <div key={i} className={'calc-tr' + (near ? ' near' : '')}>
                <span>{i + 1}</span>
                <span>Dose {(i % perDay) + 1} of Day {Math.floor(i / perDay) + 1}</span>
                <span><input className="calc-qty" inputMode="decimal" value={qty[i]} onChange={e => { const v = Number(e.target.value.replace(/[^\d.]/g, '')) || 0; setQty(qty.map((q, j) => (j === i ? v : q))) }} /></span>
                <span>{r.total.toFixed(1)} mg</span>
                <span className="row" style={{ gap: 10 }}><i className="calc-bar"><i style={{ width: Math.min(100, r.pct) + '%' }} /></i>{r.pct.toFixed(1)}%{near && ' · near steady state'}</span>
              </div>
            )
          })}
        </div>
        <div className="between"><button className="btn btn-primary btn-sm" onClick={() => setQty([...qty, 1])}><Plus size={13} />Add another dose</button><span className="tiny muted">Set quantity to 0 if a dose was missed. Totals update.</span></div>
        <span className="tiny muted">Estimate only, based on reported half-life and doses actually taken. Not personalized medical guidance. Talk to the prescriber about missed doses.</span>
      </div>
    </>
  )
}

/** Enough rows to pass about 5 half-lives, at least 4 and at most 30. */
function defaultRows(perDay: number, hl: number) {
  const n = Math.min(30, Math.max(4, Math.ceil((5 * hl) / (24 / perDay)) + 1))
  return Array(n).fill(1) as number[]
}

/** Percent of steady state over time, with a sawtooth between doses. */
function BuildChart({ hl, tau, r }: { hl: number; tau: number; r: number }) {
  const W = 520, H = 220, L = 36, B = 22, T = 10
  const span = Math.max(hl * 8, tau * 4)
  const yMax = 125
  const x = (t: number) => L + ((W - L - 8) * t) / span, y = (p: number) => T + (H - T - B) * (1 - p / yMax)
  const steady = 1 / (1 - r)
  const pts: [number, number][] = [[0, 0]]
  let amt = 0
  for (let t = 0; t <= span + 1e-6; t += tau) {
    amt += 1; pts.push([t, (100 * amt) / steady])
    const next = Math.min(t + tau, span); const steps = 8
    for (let s = 1; s <= steps; s++) { const tt = t + ((next - t) * s) / steps; pts.push([tt, (100 * amt * Math.pow(0.5, (tt - t) / hl)) / steady]) }
    amt *= r
  }
  const line = pts.map(([t, p], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(p).toFixed(1)}`).join('')
  const ticks = Array.from({ length: 9 }, (_, i) => (span * i) / 8)
  const ss = 4 * hl
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Build-up over time">
      <defs><linearGradient id="calc-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b9888" stopOpacity=".9" /><stop offset="1" stopColor="#6b9888" stopOpacity=".05" /></linearGradient></defs>
      {[0, 25, 50, 75, 100, 125].map(p => <g key={p}><line x1={L} x2={W - 8} y1={y(p)} y2={y(p)} stroke={p === 100 ? '#f19a9a' : '#eef0ef'} strokeDasharray={p === 100 ? '3 3' : undefined} /><text x={L - 6} y={y(p) + 3} textAnchor="end" fontSize="9" fill="#545a69">{p}%</text></g>)}
      <path d={`${line}L${x(span)},${y(0)}L${x(0)},${y(0)}Z`} fill="url(#calc-g)" />
      <path d={line} fill="none" stroke="#5a8576" strokeWidth="1.5" />
      <line x1={x(ss)} x2={x(ss)} y1={y(118)} y2={y(0)} stroke="#2d6b55" strokeDasharray="4 3" strokeWidth="1.5" />
      <rect x={x(ss) - 46} y={y(122)} width="92" height="22" rx="7" fill="#fff" stroke="#6b9888" />
      <text x={x(ss)} y={y(122) + 15} textAnchor="middle" fontSize="10" fontWeight="600" fill="#00081f">{Math.round(4 * hl)}–{Math.round(5 * hl)} h</text>
      {ticks.map(t => <text key={t} x={x(t)} y={H - 6} textAnchor="middle" fontSize="9" fill="#545a69">{Math.round(t)}</text>)}
    </svg>
  )
}
