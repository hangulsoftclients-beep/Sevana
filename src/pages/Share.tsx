import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Eye, FileText, Pencil, Plus, Download, Trash2 } from 'lucide-react'
import logo from '../assets/illustrations/logo.png'
import shareArt from '../assets/illustrations/share.png'
import { PageHead } from '../components/Layout'
import { Modal, Seg, Upgrade, useToast } from '../components/ui'
import { Chart, avg, dims, insightsFor, linksFor } from './Insights'
import { fromISO, isUnlocked, toISO, todayISO, uid, useStore, type CheckIn, type SharedSummary } from '../store'

/* Share: Figma 679:36240 (locked), 2314:517941 (form), 1011:27207 (preview). */

const types = ['Recent Check-in Summary', 'Before an appointment', 'Medicine review', 'Full history']
const ranges = [['7', 'Last 7 days'], ['30', 'Last 30 Days'], ['90', 'Last 90 days'], ['appt', 'Since my last appointment']] as const
/** Dimensions you can include, matched to the chart's dimensions. */
const include = [
  ['mood', 'Mood'], ['sleep', 'Sleep'], ['appetite', 'Food / Appetite'], ['energy', 'Energy'], ['irritability', 'Anger / Irritability'],
  ['engagement', 'Engagement'], ['calm', 'Emotional Regulation'], ['activity', 'Physical Activity'], ['meaningful', 'Purpose-Based Action'],
] as const
const shortDate = (iso: string) => fromISO(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - (n - 1)); return toISO(d) }

export default function Share() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'history' ? 'history' : 'share'
  const head = <PageHead title="Share" sub="Make a summary for your care team. You choose what’s included." />
  if (!isUnlocked(state.plan, 'share')) return <>{head}<Upgrade art={shareArt} feature="Share" /></>
  return (
    <>{head}
      <Seg value={tab} onChange={t => setParams(t === 'share' ? {} : { tab: t }, { replace: true })} options={[{ value: 'share', label: 'Share' }, { value: 'history', label: 'History' }]} />
      {tab === 'share' ? <Builder /> : <History />}
    </>
  )
}

type Form = Omit<SharedSummary, 'id' | 'createdAt'> & { range: string; seva: string; notes: boolean; medicine: boolean; timeline: boolean; extra: string }

function lastApptBefore(appts: { when: string; cancelled?: boolean }[], provider?: string) {
  const now = Date.now()
  const past = appts.filter(a => !a.cancelled && !isNaN(+new Date(a.when)) && +new Date(a.when) < now && (!provider || (a as { provider?: string }).provider === provider))
    .map(a => toISO(new Date(a.when))).sort()
  return past[past.length - 1]
}

function Builder() {
  const { state, update } = useStore()
  const toast = useToast()
  const doctors = state.careTeam.filter(p => !p.past)
  const [f, setF] = useState<Form>({
    type: types[0]!, title: types[0]!, doctor: '', range: '30', from: daysAgo(30), to: todayISO(),
    include: ['mood', 'sleep', 'energy', 'irritability', 'calm', 'meaningful'], seva: '', notes: true, medicine: true, timeline: true, extra: '',
  })
  const [addDoc, setAddDoc] = useState(false)
  const [doc, setDoc] = useState({ name: '', role: 'Psychiatrist' })
  const [preview, setPreview] = useState(false)
  const [editSeva, setEditSeva] = useState(false)
  const set = (p: Partial<Form>) => setF({ ...f, ...p })
  const pickRange = (r: string) => {
    if (r === 'appt') { const d = lastApptBefore(state.appointments, f.doctor || undefined); set({ range: r, from: d ?? daysAgo(30), to: todayISO() }); if (!d) toast.show('No past appointment found, showing the last 30 days') }
    else set({ range: r, from: daysAgo(+r), to: todayISO() })
  }
  const inRange = Object.values(state.checkins).filter(c => c.date >= f.from && c.date <= f.to)
  const auto = useMemo(() => sevaSummary(inRange, state.checkins, f.from), [inRange, state.checkins, f.from])
  const seva = f.seva || auto

  return (
    <div className="card sh-form">
      <div className="row" style={{ gap: 12 }}><span className="icon-tile"><FileText size={15} /></span><div className="h-md">Choose what to share</div></div>
      <div className="field"><label className="label">Summary type</label>
        <select className="select" value={f.type} onChange={e => set({ type: e.target.value, title: f.title === f.type ? e.target.value : f.title })}>{types.map(t => <option key={t}>{t}</option>)}</select></div>
      <div className="field"><label className="label">Summary title</label><input className="input" value={f.title} onChange={e => set({ title: e.target.value })} /></div>
      <div className="field"><label className="label">Who is this for?</label>
        <div className="row">
          <select className="select grow" value={f.doctor} onChange={e => {
            const d = e.target.value, last = d ? lastApptBefore(state.appointments, d) : undefined
            set({ doctor: d, ...(last ? { from: last, to: todayISO(), range: 'appt' } : {}) })
          }}>
            <option value="">Select a doctor</option>{doctors.map(d => <option key={d.id} value={d.name}>{d.name} · {d.role}</option>)}</select>
          <button className="btn btn-dashed btn-sm" onClick={() => setAddDoc(true)}><Plus size={13} />Add a doctor</button>
        </div>
        <span className="tiny muted">If you select an existing doctor, the last appointment date will be auto-filled in the form date.</span></div>
      <div className="field"><label className="label">Date range</label>
        <div className="in-chips">{ranges.map(([v, l]) => <button key={v} className={f.range === v ? 'on' : ''} onClick={() => pickRange(v)}>{f.range === v && <Check size={11} />}{l}</button>)}</div></div>
      <div className="field"><label className="label">Custom date</label>
        <div className="row">
          <input className="input" style={{ width: 170 }} type="date" value={f.from} max={f.to} onChange={e => set({ from: e.target.value, range: 'custom' })} />
          <input className="input" style={{ width: 170 }} type="date" value={f.to} min={f.from} max={todayISO()} onChange={e => set({ to: e.target.value, range: 'custom' })} />
        </div>
        <span className="small">This range has {inRange.length} Daily Check-in {inRange.length === 1 ? 'day' : 'days'}. The summary covers the start and end dates in text.</span></div>
      <div className="field">
        <div className="between"><label className="label">What to include</label>
          <button className="link small" style={{ fontWeight: 600 }} onClick={() => set({ include: f.include.length === include.length ? [] : include.map(i => i[0]) })}>{f.include.length === include.length ? 'Clear all' : 'Select all'}</button></div>
        <div className="sh-include">{include.map(([k, l]) => {
          const on = f.include.includes(k)
          return <button key={k} className={on ? 'on' : ''} onClick={() => set({ include: on ? f.include.filter(x => x !== k) : [...f.include, k] })}>{on && <Check size={11} />}{l}</button>
        })}</div>
        {state.prefs.customItems.length > 0 && <>
          <label className="label" style={{ marginTop: 8 }}>Other tracking dimensions</label>
          <div className="in-chips">{state.prefs.customItems.map(c => {
            const k = 'custom:' + c.name, on = f.include.includes(k)
            return <button key={k} className={on ? 'on' : ''} onClick={() => set({ include: on ? f.include.filter(x => x !== k) : [...f.include, k] })}>{on && <Check size={11} />}{c.name}</button>
          })}</div>
        </>}
      </div>
      <div className="field"><label className="label">A Seva-written summary</label>
        <div className="sh-seva">
          {editSeva ? <textarea className="textarea" rows={4} value={seva} onChange={e => set({ seva: e.target.value })} onBlur={() => setEditSeva(false)} autoFocus />
            : <p>{seva || 'What changed since your last visit'}</p>}
          {!editSeva && <button className="icon-btn" onClick={() => setEditSeva(true)} aria-label="Edit the summary"><Pencil size={14} /></button>}
        </div></div>
      <div className="sh-toggles">
        {([['notes', 'Include notes'], ['medicine', 'Include medicine'], ['timeline', 'Include timeline']] as const).map(([k, l]) => (
          <label key={k} className="row" style={{ gap: 10, cursor: 'pointer' }}>
            <button role="switch" aria-checked={f[k]} className={'switch' + (f[k] ? ' on' : '')} onClick={() => set({ [k]: !f[k] } as Partial<Form>)} />{l}</label>
        ))}
      </div>
      <div className="field"><label className="label">Additional note <span className="opt">(optional)</span></label>
        <textarea className="textarea" rows={3} maxLength={500} placeholder="Questions, things you noticed, any thing else." value={f.extra} onChange={e => set({ extra: e.target.value })} /></div>
      <button className="btn btn-outline btn-sm" style={{ alignSelf: 'flex-start', minWidth: 140 }} onClick={() => setPreview(true)}><Eye size={14} />Preview</button>

      {addDoc && (
        <Modal title="Add a doctor" sub="They’ll be added to your care team." onClose={() => setAddDoc(false)} width={420}>
          <div className="field"><label className="label">Name</label><input className="input" placeholder="e.g; Dr. Lee" value={doc.name} onChange={e => setDoc({ ...doc, name: e.target.value })} /></div>
          <div className="field"><label className="label">Role</label><select className="select" value={doc.role} onChange={e => setDoc({ ...doc, role: e.target.value })}>{['Psychiatrist', 'Primary care doctor', 'Therapist', 'Care coordinator', 'Other'].map(r => <option key={r}>{r}</option>)}</select></div>
          <button className="btn btn-primary" disabled={!doc.name.trim()} onClick={() => {
            update(s => ({ ...s, careTeam: [...s.careTeam, { id: uid(), name: doc.name.trim(), role: doc.role, startDate: new Date().toISOString() }] }))
            set({ doctor: doc.name.trim() }); setDoc({ name: '', role: 'Psychiatrist' }); setAddDoc(false)
          }}>Add</button>
        </Modal>
      )}
      {preview && <Preview f={{ ...f, seva }} onClose={() => setPreview(false)} onSaved={() => {
        update(s => ({ ...s, shares: [{ id: uid(), title: f.title, type: f.type, doctor: f.doctor, from: f.from, to: f.to, include: f.include, createdAt: new Date().toISOString() }, ...s.shares] }))
      }} />}
      {toast.node}
    </div>
  )
}

/** A short, plain summary of the period, written from the data. */
function sevaSummary(inRange: CheckIn[], all: Record<string, CheckIn>, from: string) {
  if (!inRange.length) return ''
  const before = Object.values(all).filter(c => c.date < from).slice(-inRange.length)
  const mean = (list: CheckIn[], k: 'mood' | 'sleep' | 'energy') => avg(list.map(c => c[k]).filter((v): v is number => v !== undefined))
  const lines: string[] = []
  for (const [k, l] of [['mood', 'Mood'], ['sleep', 'Sleep'], ['energy', 'Energy']] as const) {
    const now = mean(inRange, k), was = mean(before, k)
    if (isNaN(now)) continue
    if (!isNaN(was) && Math.abs(now - was) >= 0.4) lines.push(`${l} ${now > was ? 'went up' : 'went down'} (${was.toFixed(1)} → ${now.toFixed(1)}${k === 'sleep' ? ' hours' : ''}).`)
    else lines.push(`${l} averaged ${now.toFixed(1)}${k === 'sleep' ? ' hours' : ' out of 5'}.`)
  }
  const missed = inRange.filter(c => c.medication === 'none').length
  if (missed) lines.push(`Medicine was missed on ${missed} ${missed === 1 ? 'day' : 'days'}.`)
  return lines.join(' ')
}

function Preview({ f, onClose, onSaved }: { f: Form; onClose: () => void; onSaved: () => void }) {
  const { state } = useStore()
  const name = state.profile.firstName || state.account?.name.split(' ')[0] || 'You'
  const days: string[] = []
  for (let d = fromISO(f.from); toISO(d) <= f.to && days.length < 400; d.setDate(d.getDate() + 1)) days.push(toISO(d))
  const inRange = Object.values(state.checkins).filter(c => c.date >= f.from && c.date <= f.to)
  const notices = insightsFor(linksFor(inRange), state.checkins).slice(0, 3)
  const events = state.timeline.filter(e => { const d = new Date(/^\d{4}$/.test(e.start) ? `1 January ${e.start}` : /^[A-Za-z]/.test(e.start) ? `1 ${e.start}` : e.start); return !isNaN(+d) && toISO(d) >= f.from && toISO(d) <= f.to })
  const shown = dims.filter(d => f.include.includes(d.key))
  const notes = f.notes ? inRange.filter(c => c.quickNote || c.notableNote).slice(-5) : []
  const meds = state.profile.medicines.filter(m => !m.stopped)
  const download = () => { onSaved(); setTimeout(() => window.print(), 50) }
  return (
    <Modal title="" onClose={onClose} width={760}>
      <div className="sh-doc" id="share-print">
        <div className="between sh-doc-head"><img src={logo} alt="Sevana" height={26} /><span className="small">Prepared {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span></div>
        <div><div className="h-md">{f.title}</div><div className="tiny muted">{name}{f.doctor && ` · for ${f.doctor}`} · {shortDate(f.from)} – {shortDate(f.to)} · {inRange.length} check-in days</div></div>
        <section><h4>Summary &amp; Concerns</h4><div className="sh-box">{f.seva || 'No check-ins in this range yet.'}{f.extra && <p style={{ margin: '8px 0 0' }}><b>Note: </b>{f.extra}</p>}</div></section>
        {shown.length > 0 && <section>
          <div className="between"><h4>Insights</h4><span className="row tiny" style={{ gap: 10 }}>{shown.map(d => <span key={d.key} className="row" style={{ gap: 4, color: d.color }}><i style={{ width: 10, height: 2, background: d.color, display: 'inline-block' }} />{d.label}</span>)}</span></div>
          <Chart days={days} dims={shown} marks={f.timeline ? ['life', 'health', 'appt'] : []} />
        </section>}
        {notices.length > 0 && <section><h4>Sevana Notices</h4>{notices.map((n, i) => <div key={i} className={'in-card ' + n.kind} style={{ padding: 14 }}><b>{n.title}</b><span>{n.text}</span></div>)}</section>}
        {f.medicine && <section><h4>Medicine</h4>{meds.length ? meds.map((m, i) => <div key={i} className="small">{m.name} {m.dose}{m.often && ` · ${m.often}`}{m.feels && ` · feels ${m.feels.toLowerCase()}`}</div>) : <div className="small muted">None listed.</div>}
          {inRange.some(c => c.medication) && <div className="small muted">Taken on {inRange.filter(c => c.medication === 'taken').length} of {inRange.filter(c => c.medication).length} days answered.</div>}</section>}
        {f.timeline && events.length > 0 && <section><h4>New Timelines</h4>{events.map(e => <div key={e.id} className="small">{e.start} · {e.title}</div>)}</section>}
        {notes.length > 0 && <section><h4>Notes</h4>{notes.map(c => <div key={c.date} className="small"><b>{shortDate(c.date)}:</b> {[c.quickNote, c.notableNote].filter(Boolean).join(' ')}</div>)}</section>}
        <p className="tiny muted sh-foot">Prepared from {name}’s own record in Sēvana. It reflects what was logged and is not a diagnosis.</p>
      </div>
      <button className="btn btn-primary btn-sm no-print" style={{ alignSelf: 'flex-end' }} onClick={download}><Download size={14} />Save and download as PDF</button>
    </Modal>
  )
}

function History() {
  const { state, update } = useStore()
  return (
    <div className="card care-card">
      <div className="h-md">Shared summaries</div>
      {state.shares.length === 0 && <div className="small muted">Summaries you download appear here.</div>}
      {state.shares.map(s => (
        <div key={s.id} className="care-person">
          <div><b>{s.title}</b><span className="tiny">{[s.doctor && `For ${s.doctor}`, `${shortDate(s.from)} – ${shortDate(s.to)}`, `Made ${new Date(s.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`].filter(Boolean).join(' · ')}</span></div>
          <button className="btn btn-outline btn-sm" onClick={() => update(st => ({ ...st, shares: st.shares.filter(x => x.id !== s.id) }))}><Trash2 size={13} />Remove</button>
        </div>
      ))}
    </div>
  )
}
