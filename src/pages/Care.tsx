import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Plus, Pencil, Trash2, X, Stethoscope, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, FileText, ClipboardList,
  CalendarDays, Eye, BarChart3, Hourglass,
} from 'lucide-react'
import { PageHead } from '../components/Layout'
import { Modal, Seg, useToast } from '../components/ui'
import { fromISO, toISO, todayISO, uid, useStore, type Appointment, type CarePerson, type Medicine } from '../store'

/* Care: Figma Section 16 (1575:93399 care team, 2446:37784 appointments, 2465:40028 medicine). */

type Tab = 'team' | 'appointments' | 'medicine'
const tabs: Tab[] = ['team', 'appointments', 'medicine']

const longDay = (iso: string) => {
  const d = new Date(iso)
  if (isNaN(+d)) return iso
  const n = d.getDate(), sfx = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'
  return `${n}${sfx} ${d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
}
/** Appointment time as a Date, or null for old free-text entries. */
const apptDate = (a: Appointment) => { const d = new Date(a.when); return isNaN(+d) ? null : d }
const apptLabel = (a: Appointment) => {
  const d = apptDate(a)
  if (!d) return a.when
  const day = toISO(d) === todayISO() ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `${day}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}`
}

export default function Care() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = tabs.includes(params.get('tab') as Tab) ? params.get('tab') as Tab : 'team'
  return (
    <>
      <PageHead title="Care" sub="Care team, appointments and medicine in one place." />
      <Seg value={tab} onChange={t => setParams(t === 'team' ? {} : { tab: t }, { replace: true })}
        options={[{ value: 'team', label: 'Care team' }, { value: 'appointments', label: 'Appointments' }, { value: 'medicine', label: 'Medicine' }]} />
      {tab === 'team' && <Team />}
      {tab === 'appointments' && <Appointments />}
      {tab === 'medicine' && <Medicines />}
    </>
  )
}

/* ---------- Care team ---------- */

function Team() {
  const { state, update } = useStore()
  const [when, setWhen] = useState<'current' | 'past'>('current')
  const [person, setPerson] = useState<CarePerson | null>(null)
  const [appt, setAppt] = useState<Partial<Appointment> | null>(null)
  const people = state.careTeam.filter(p => (when === 'past') === !!p.past)
  const setPast = (id: string, past: boolean) => update(s => ({
    ...s, careTeam: s.careTeam.map(x => x.id === id ? { ...x, past, endDate: past ? new Date().toISOString() : undefined, startDate: past ? x.startDate : new Date().toISOString() } : x),
  }))
  return (
    <div className="card care-card">
      <div className="between">
        <div className="h-md">{when === 'current' ? 'Current care team' : 'Past care team'}</div>
        <Seg style={{ width: 170 }} value={when} onChange={setWhen} options={[{ value: 'current', label: 'Current' }, { value: 'past', label: 'Past' }]} />
      </div>
      {people.length === 0 && <div className="small muted">{when === 'current' ? 'No one here yet. Add the people who help with your care.' : 'No past care team yet.'}</div>}
      {people.map(p => (
        <div key={p.id} className="care-person">
          <div>
            <b>{p.name}</b><span>{p.role}</span>
            <span className="care-dates"><span>Start date: {longDay(p.startDate)}</span>{p.past && p.endDate && <span>End date: {longDay(p.endDate)}</span>}</span>
          </div>
          {p.past
            ? <button className="btn btn-primary btn-sm" onClick={() => setPast(p.id, false)}><Stethoscope size={13} />See them again</button>
            : <div className="row">
              <button className="btn btn-primary btn-sm" onClick={() => setAppt({ provider: p.name })}><Plus size={13} />Add appointment</button>
              <button className="btn btn-primary btn-sm" onClick={() => setPerson(p)}><Pencil size={13} />Edit</button>
              <button className="btn btn-outline btn-sm" onClick={() => setPast(p.id, true)}><Trash2 size={13} />End</button>
            </div>}
        </div>
      ))}
      {when === 'current' && <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPerson({ id: '', name: '', role: 'Psychiatrist', startDate: new Date().toISOString() })}><Plus size={14} />Add someone</button>}
      {person && (
        <Modal title={person.id ? 'Edit care team member' : 'Add someone'} onClose={() => setPerson(null)}>
          <div className="field"><label className="label">Name</label><input className="input" placeholder="e.g; Dr John" value={person.name} onChange={e => setPerson({ ...person, name: e.target.value })} /></div>
          <div className="field"><label className="label">Role</label><select className="select" value={person.role} onChange={e => setPerson({ ...person, role: e.target.value })}>{['Psychiatrist', 'Primary care doctor', 'Therapist', 'Care coordinator', 'Peer support specialist', 'Other'].map(r => <option key={r}>{r}</option>)}</select></div>
          <div className="field"><label className="label">Start date</label><input className="input" type="date" value={person.startDate.slice(0, 10)} onChange={e => setPerson({ ...person, startDate: new Date(e.target.value).toISOString() })} /></div>
          <button className="btn btn-primary" disabled={!person.name.trim()} onClick={() => {
            update(s => ({ ...s, careTeam: person.id ? s.careTeam.map(x => x.id === person.id ? person : x) : [...s.careTeam, { ...person, id: uid() }] })); setPerson(null)
          }}>Save</button>
        </Modal>
      )}
      {appt && <ApptModal appt={appt} onClose={() => setAppt(null)} />}
    </div>
  )
}

function ApptModal({ appt: init, onClose }: { appt: Partial<Appointment>; onClose: () => void }) {
  const { state, update } = useStore()
  const [appt, setAppt] = useState(init)
  const providers = state.careTeam.filter(p => !p.past).map(p => p.name)
  return (
    <Modal title={appt.id ? 'Edit appointment' : 'Add appointment'} onClose={onClose} width={520}>
      <div className="field"><label className="label">Appointment type</label>
        <input className="input" list="appt-types" placeholder="e.g; Therapy" value={appt.title ?? ''} onChange={e => setAppt({ ...appt, title: e.target.value })} />
        <datalist id="appt-types">{['Therapy', 'Psychiatry', 'Follow-up', 'Check-up', 'Group session'].map(t => <option key={t} value={t} />)}</datalist></div>
      <div className="field"><label className="label">Doctor or provider</label>
        <input className="input" list="appt-providers" placeholder="e.g; Dr. Lee" value={appt.provider ?? ''} onChange={e => setAppt({ ...appt, provider: e.target.value })} />
        <datalist id="appt-providers">{providers.map(p => <option key={p} value={p} />)}</datalist></div>
      <div className="grid-2">
        <div className="field"><label className="label">Date and time</label><input className="input" type="datetime-local" value={apptDate(appt as Appointment) ? appt.when : ''} onChange={e => setAppt({ ...appt, when: e.target.value })} /></div>
        <div className="field"><label className="label">Repeats</label>
          <select className="select" value={appt.repeat ?? ''} onChange={e => setAppt({ ...appt, repeat: e.target.value })}>
            <option value="">Does not repeat</option>{['Weekly', 'Every 2 weeks', 'Monthly'].map(r => <option key={r}>{r}</option>)}</select></div>
      </div>
      <div className="field"><label className="label">Location or meeting link</label><input className="input" placeholder="e.g; In person, Video" value={appt.location ?? ''} onChange={e => setAppt({ ...appt, location: e.target.value })} /></div>
      <div className="field"><label className="label">Notes <span className="opt">(optional)</span></label><textarea className="textarea" value={appt.notes ?? ''} onChange={e => setAppt({ ...appt, notes: e.target.value })} /></div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn-outline btn-sm" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary btn-sm" disabled={!appt.title?.trim() || !appt.when} onClick={() => {
          const a: Appointment = { id: appt.id ?? uid(), title: appt.title!.trim(), provider: appt.provider ?? '', when: appt.when!, location: appt.location ?? '', notes: appt.notes ?? '', repeat: appt.repeat || undefined, cancelled: appt.cancelled, outcome: appt.outcome }
          update(s => ({ ...s, appointments: appt.id ? s.appointments.map(x => x.id === a.id ? a : x) : [...s.appointments, a] })); onClose()
        }}>Save appointment</button>
      </div>
    </Modal>
  )
}

/* ---------- Appointments ---------- */

function Appointments() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [open, setOpen] = useState(true)
  const [edit, setEdit] = useState<Partial<Appointment> | null>(null)
  const [review, setReview] = useState<Appointment | null>(null)
  const now = new Date(new Date().setHours(0, 0, 0, 0)).getTime() // today counts as upcoming all day
  const sorted = [...state.appointments].sort((a, b) => (apptDate(a)?.getTime() ?? 0) - (apptDate(b)?.getTime() ?? 0))
  const upcoming = sorted.filter(a => !a.cancelled && (apptDate(a)?.getTime() ?? Infinity) >= now)
  const past = sorted.filter(a => !upcoming.includes(a)).reverse()
  const today = upcoming.find(a => { const d = apptDate(a); return d && toISO(d) === todayISO() })
  const byDay = useMemo(() => {
    const m = new Map<string, 'up' | 'past'>()
    for (const a of state.appointments) { const d = apptDate(a); if (d && !a.cancelled) m.set(toISO(d), d.getTime() >= now ? 'up' : 'past') }
    return m
  }, [state.appointments, now])
  const cells = useMemo(() => {
    const lead = (cursor.getDay() + 6) % 7 // weeks start on Monday
    const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()
    return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => new Date(cursor.getFullYear(), cursor.getMonth(), i - lead + 1))
  }, [cursor])
  const cancel = (id: string) => update(s => ({ ...s, appointments: s.appointments.map(x => x.id === id ? { ...x, cancelled: true } : x) }))
  const summary = () => nav('/app/share')
  const who = (a: Appointment) => [a.provider, a.title].filter(Boolean).join(' · ')
  const meta = (a: Appointment) => [apptLabel(a), a.location, a.repeat].filter(Boolean).join(' · ')

  return (
    <>
      {today && (
        <div className="appt-banner">
          <span>You have an appointment today at {apptDate(today)!.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}{today.provider && ` with ${today.provider}`}. Want a summary to bring?</span>
          <button className="btn btn-primary btn-sm" onClick={summary}><FileText size={13} />Prepare summary</button>
        </div>
      )}
      <div className="card appt-cal">
        <div className="between">
          <div className="row" style={{ gap: 14 }}>
            <button className="icon-btn" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={16} /></button>
            <span className="appt-month"><b>{cursor.toLocaleDateString('en-US', { month: 'long' })}</b> {cursor.getFullYear()}</span>
            <button className="icon-btn" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight size={16} /></button>
            {open && <span className="appt-key"><i className="up" />Upcoming appointment <i className="past" />Past appointment</span>}
          </div>
          <div className="row">
            <button className="btn btn-primary btn-sm" onClick={() => setEdit({})}><Plus size={13} />Add appointment</button>
            <button className="icon-btn" onClick={() => setOpen(!open)} aria-label={open ? 'Hide calendar' : 'Show calendar'}>{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
          </div>
        </div>
        {open && (
          <div className="appt-grid">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="dow">{d}</div>)}
            {cells.map((d, i) => {
              const iso = toISO(d), kind = byDay.get(iso)
              return (
                <button key={iso} className={['cell', i % 7 >= 5 ? 'wkend' : ''].join(' ')}
                  onClick={() => setEdit({ when: `${iso}T10:00` })} title="Add an appointment on this day">
                  <span className={[kind ?? '', iso === todayISO() ? 'today' : '', d.getMonth() !== cursor.getMonth() ? 'other' : ''].join(' ')}>{d.getDate()}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
      <div className="card care-card">
        <div className="h-md">Upcoming</div>
        {upcoming.length === 0 && <div className="small muted">No upcoming appointments.</div>}
        {upcoming.map(a => (
          <div key={a.id} className="appt-row up">
            <div><b>{who(a)}</b><span>{meta(a)}</span></div>
            <div className="row">
              <button className="btn btn-primary btn-sm" onClick={summary}><FileText size={13} />Prepare summary</button>
              <button className="btn btn-primary btn-sm" onClick={() => setEdit(a)}><Pencil size={13} />Edit</button>
              <button className="btn btn-outline btn-sm" onClick={() => cancel(a.id)}><Trash2 size={13} />Cancel</button>
            </div>
          </div>
        ))}
        {past.length > 0 && <div className="h-md">Past</div>}
        {past.map(a => (
          <div key={a.id} className="appt-row past">
            <div><b>{who(a)}</b><span>{meta(a)}</span></div>
            {a.cancelled ? <span className="appt-tag">Cancelled</span>
              : <button className="btn btn-outline btn-sm" onClick={() => setReview(a)}><ClipboardList size={13} />{a.outcome ? 'Your notes' : 'How did it go?'}</button>}
          </div>
        ))}
      </div>
      {edit && <ApptModal appt={edit} onClose={() => setEdit(null)} />}
      {review && <ReviewModal appt={review} onClose={() => setReview(null)} />}
    </>
  )
}

function ReviewModal({ appt, onClose }: { appt: Appointment; onClose: () => void }) {
  const { update } = useStore()
  const [text, setText] = useState(appt.outcome ?? '')
  return (
    <Modal title="How did it go?" sub={[appt.provider, appt.title].filter(Boolean).join(' · ')} onClose={onClose} width={480}>
      <textarea className="textarea" rows={5} maxLength={500} placeholder="What was discussed, any changes, what you want to remember…" value={text} onChange={e => setText(e.target.value)} />
      <button className="btn btn-primary" onClick={() => { update(s => ({ ...s, appointments: s.appointments.map(x => x.id === appt.id ? { ...x, outcome: text.trim() } : x) })); onClose() }}>Save</button>
    </Modal>
  )
}

/* ---------- Medicine ---------- */

const blankMed: Medicine = { name: '', dose: '', often: '', form: '', prescribedBy: '', started: '', feels: '' }
const monthYear = (iso?: string) => iso ? fromISO(iso.slice(0, 10)).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''

export function Medicines() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const toast = useToast()
  const meds = state.profile.medicines
  const [edit, setEdit] = useState<{ i: number; m: Medicine } | null>(null)
  const [view, setView] = useState<Medicine | null>(null)
  const [pick, setPick] = useState('')
  const [range, setRange] = useState(30)
  const setMeds = (list: Medicine[]) => update(s => ({ ...s, profile: { ...s.profile, medicines: list } }))
  const current = meds.map((m, i) => ({ m, i })).filter(x => !x.m.stopped)

  // Daily answers from check-ins over the chosen range.
  const days = useMemo(() => Array.from({ length: range }, (_, k) => {
    const d = new Date(); d.setDate(d.getDate() - (range - 1 - k))
    const iso = toISO(d), c = state.checkins[iso]
    const relevant = !pick || !c?.meds?.length || c.meds.includes(pick)
    return { iso, d, v: relevant ? c?.medication : undefined }
  }), [state.checkins, range, pick])
  const answered = days.filter(d => d.v)
  const taken = answered.filter(d => d.v === 'taken').length + answered.filter(d => d.v === 'partial').length * 0.5
  const pct = answered.length ? Math.round((taken / answered.length) * 100) : 0
  const missed = answered.filter(d => d.v === 'none')
  const missDay = (() => {
    if (missed.length < 2) return ''
    const count = new Map<string, number>()
    for (const d of missed) { const w = d.d.toLocaleDateString('en-US', { weekday: 'long' }); count.set(w, (count.get(w) ?? 0) + 1) }
    const [w, n] = [...count].sort((a, b) => b[1] - a[1])[0]!
    return n >= 2 ? `Most missed doses were on ${w}s. Talk to your prescriber if doses are hard to keep up.` : ''
  })()
  const r = 60, circ = 2 * Math.PI * r

  return (
    <>
      <div className="card care-card">
        <div className="between">
          <div className="h-md">Current Medicine</div>
          <div className="row">
            <button className="btn btn-primary btn-sm" onClick={() => nav('/app/resources?calc=1')}><Hourglass size={13} />Medicine building up</button>
            <button className="btn btn-primary btn-sm" onClick={() => setEdit({ i: -1, m: { ...blankMed, started: todayISO() } })}><Plus size={13} />Add medicine</button>
          </div>
        </div>
        {current.length === 0 && <div className="small muted">No medicine added yet.</div>}
        {current.map(({ m, i }) => (
          <div key={i} className="care-person">
            <div>
              <b>{m.name}{m.dose && <em>({m.dose})</em>}</b>
              <span className="tiny">{[m.often, m.prescribedBy && `Prescribed by ${m.prescribedBy}`, m.started && `Started ${monthYear(m.started)}`].filter(Boolean).join(' · ')}</span>
              {m.feels && <span className="tiny">Feels: {m.feels}</span>}
            </div>
            <div className="row">
              <button className="btn btn-primary btn-sm" onClick={() => setEdit({ i, m: { ...blankMed, ...m } })}><Pencil size={13} />Edit</button>
              <button className="btn btn-outline btn-sm" onClick={() => setMeds(meds.map((x, j) => j === i ? { ...x, stopped: todayISO() } : x))}><X size={13} />Stop</button>
            </div>
          </div>
        ))}
      </div>

      <div className="med-two">
        <div className="card care-card">
          <div className="between">
            <div className="h-md">Medicine progress</div>
            <div className="row">
              <select className="select pill" value={pick} onChange={e => setPick(e.target.value)}>
                <option value="">All medicine</option>{meds.map(m => <option key={m.name}>{m.name}</option>)}</select>
              <select className="select pill" value={range} onChange={e => setRange(+e.target.value)}>
                {[7, 30, 90].map(n => <option key={n} value={n}>Last {n} days</option>)}</select>
            </div>
          </div>
          <div className="between tiny muted">
            <span>{days[0]!.d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – {days[days.length - 1]!.d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
            <span style={{ color: 'var(--forest)' }}>{answered.length ? `${answered.filter(d => d.v !== 'none').length} of ${answered.length} days taken` : 'No answers yet'}</span>
          </div>
          <div className="med-chart">
            <div className="med-key"><span><i className="t" />Taken</span><span><i className="p" />Partial</span><span><i className="m" />Missed</span></div>
            <div className="med-bars">
              {days.map(d => <span key={d.iso} title={`${d.d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${d.v ?? 'no answer'}`}
                className={d.v === 'taken' ? 't' : d.v === 'partial' ? 'p' : d.v === 'none' ? 'm' : ''} />)}
            </div>
            <div className="med-axis">{days.filter((_, k) => k % Math.ceil(range / 5) === 0).map(d => <span key={d.iso}>{d.d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>)}</div>
          </div>
          {!answered.length && <p className="tiny muted" style={{ margin: 0 }}>Answer the Medication question in your Daily Check-in to see progress here.</p>}
        </div>
        <div className="card care-card">
          <div className="h-md">Adherence</div>
          <div className="med-pattern"><b>Pattern noticed</b><p>{missDay || (answered.length ? 'No pattern in missed doses yet.' : 'Patterns show up after a few check-ins.')}</p></div>
          <div className="med-ring">
            <svg width="164" height="164" viewBox="0 0 164 164">
              <circle cx="82" cy="82" r={r} fill="none" stroke="#e6e6e9" strokeWidth="26" />
              <circle cx="82" cy="82" r={r} fill="none" stroke="#6b9888" strokeWidth="26" strokeDasharray={`${(circ * pct) / 100} ${circ}`} transform="rotate(-90 82 82)" />
              <text x="82" y="87" textAnchor="middle" fontSize="14" fontWeight="500" fill="#00081f">{pct}%</text>
            </svg>
            <p>{answered.length ? `${pct}% of scheduled doses were taken during this period.` : 'No doses recorded in this period.'}</p>
          </div>
        </div>
      </div>

      <div className="card care-card">
        <div className="between">
          <div><div className="h-md">Medicine history</div><div className="tiny muted">Track periods, doses and impacts. View change history or update status from View.</div></div>
          <button className="btn btn-primary btn-sm" onClick={() => nav('/app/share')}><BarChart3 size={13} />Medicine summary</button>
        </div>
        <div className="med-table">
          <div className="head"><span>Medicine</span><span>Period</span><span>How often</span><span>Prescribed by</span><span>Impact</span><span>Status</span><span /></div>
          {meds.length === 0 && <div className="small muted" style={{ padding: 12 }}>Nothing yet.</div>}
          {meds.map((m, i) => (
            <div key={i}>
              <span><b>{m.name}</b><em>{m.dose}</em></span>
              <span className="tiny">Start: {m.started ? longDay(m.started) : 'Not recorded'}<br />End: {m.stopped ? longDay(m.stopped) : 'Not recorded'}</span>
              <span>{m.often || '—'}</span>
              <span className="tiny">{m.prescribedBy || '—'}</span>
              <span>{m.feels || '—'}</span>
              <span><i className={'med-status' + (m.stopped ? ' off' : '')}>{m.stopped ? 'Stopped' : 'Continue'}</i></span>
              <span className="row" style={{ justifyContent: 'flex-end' }}>
                {!m.stopped && <button className="btn btn-primary btn-sm" onClick={() => setEdit({ i, m: { ...blankMed, ...m } })}><Pencil size={13} />Edit</button>}
                <button className="btn btn-outline btn-sm" onClick={() => setView(m)}><Eye size={13} />View</button>
              </span>
            </div>
          ))}
        </div>
      </div>

      {edit && (
        <Modal title={edit.i === -1 ? 'Add medicine' : 'Edit medicine'} onClose={() => setEdit(null)} width={520}>
          <div className="field"><label className="label">Medicine name</label><input className="input" value={edit.m.name} onChange={e => setEdit({ ...edit, m: { ...edit.m, name: e.target.value } })} /></div>
          <div className="grid-3">
            <div className="field"><label className="label">Dose</label><input className="input" placeholder="e.g; 50mg" value={edit.m.dose} onChange={e => setEdit({ ...edit, m: { ...edit.m, dose: e.target.value } })} /></div>
            <div className="field"><label className="label">How often</label><input className="input" placeholder="Every morning" value={edit.m.often} onChange={e => setEdit({ ...edit, m: { ...edit.m, often: e.target.value } })} /></div>
            <div className="field"><label className="label">Form</label><input className="input" placeholder="Tablet" value={edit.m.form} onChange={e => setEdit({ ...edit, m: { ...edit.m, form: e.target.value } })} /></div>
          </div>
          <div className="grid-2">
            <div className="field"><label className="label">Prescribed by</label><input className="input" list="med-providers" placeholder="e.g; Dr. Lee" value={edit.m.prescribedBy ?? ''} onChange={e => setEdit({ ...edit, m: { ...edit.m, prescribedBy: e.target.value } })} />
              <datalist id="med-providers">{state.careTeam.map(p => <option key={p.id} value={p.name} />)}</datalist></div>
            <div className="field"><label className="label">Started</label><input className="input" type="date" value={edit.m.started ?? ''} onChange={e => setEdit({ ...edit, m: { ...edit.m, started: e.target.value } })} /></div>
          </div>
          <div className="field"><label className="label">How does it feel?</label>
            <div className="row">{['Better', 'Mix', 'Worse', 'Not sure'].map(f => <button key={f} className={'chip' + (edit.m.feels === f ? ' on' : '')} onClick={() => setEdit({ ...edit, m: { ...edit.m, feels: f } })}>{f}</button>)}</div></div>
          <button className="btn btn-primary" disabled={!edit.m.name.trim()} onClick={() => {
            const m = { ...edit.m, name: edit.m.name.trim() }
            setMeds(edit.i === -1 ? [...meds, m] : meds.map((x, j) => j === edit.i ? m : x)); setEdit(null); toast.show('Medicine saved')
          }}>Save</button>
        </Modal>
      )}
      {view && (
        <Modal title={`${view.name} ${view.dose}`} sub={view.stopped ? `Stopped ${longDay(view.stopped)}` : 'Currently taking'} onClose={() => setView(null)} width={440}>
          <div className="stack small" style={{ gap: 6 }}>
            {([['How often', view.often], ['Form', view.form], ['Prescribed by', view.prescribedBy], ['Started', view.started && longDay(view.started)], ['Feels', view.feels]] as const)
              .map(([k, v]) => <div key={k} className="between"><span className="muted">{k}</span><span>{v || 'Not recorded'}</span></div>)}
          </div>
          {view.stopped && <button className="btn btn-primary" onClick={() => { setMeds(meds.map(x => x === view ? { ...x, stopped: undefined } : x)); setView(null) }}><CalendarDays size={14} />Start again</button>}
        </Modal>
      )}
      {toast.node}
    </>
  )
}
